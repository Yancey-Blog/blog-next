import {
  PhotonImage,
  SamplingFilter,
  resize,
  rotate,
  fliph,
  flipv
} from '@cf-wasm/photon'
import createAvifEncoder from '@jsquash/avif/codec/enc/avif_enc.js'
import avifWasm from '@jsquash/avif/codec/enc/avif_enc.wasm?module'
import { defaultOptions } from '@jsquash/avif/meta.js'
import { orientation } from 'exifr'

import {
  contentTypeForKey,
  derivedKey,
  finalKeyFor,
  lqipKey,
  LQIP_WIDTH,
  parseDimensions,
  planTiers,
  publicUrlFor,
  TMP_KEY_PATTERN
} from './derivatives'
import type { ObjectStore } from './process'

let encoder:
  | Promise<{
      encode(
        data: Uint8Array,
        width: number,
        height: number,
        options: unknown
      ): Uint8Array
    }>
  | undefined
function avifEncoder() {
  return (encoder ??= createAvifEncoder({
    // Skip Emscripten's URL resolution. instantiateWasm uses the bundled module.
    locateFile: (path: string) => path,
    instantiateWasm(
      imports: WebAssembly.Imports,
      ready: (instance: WebAssembly.Instance) => void
    ) {
      const instance = new WebAssembly.Instance(avifWasm, imports)
      ready(instance)
      return instance.exports
    }
  }))
}

async function decode(buffer: Buffer): Promise<PhotonImage> {
  let image = PhotonImage.new_from_byteslice(buffer)
  try {
    const value = await orientation(buffer).catch(() => undefined)
    if (value === 2 || value === 5 || value === 7) fliph(image)
    if (value === 4) flipv(image)
    const angle =
      value === 3
        ? 180
        : value === 5 || value === 8
          ? 270
          : value === 6 || value === 7
            ? 90
            : 0
    if (angle) {
      const rotated = rotate(image, angle)
      image.free()
      image = rotated
    }
    return image
  } catch (error) {
    image.free()
    throw error
  }
}

export async function readOrientedSize(buffer: Buffer) {
  const image = await decode(buffer)
  try {
    return { width: image.get_width(), height: image.get_height() }
  } finally {
    image.free()
  }
}

/** WASM codecs keep the existing S3 derivative contract without a native addon. */
export async function generateDerivatives(
  store: ObjectStore,
  key: string,
  buffer: Buffer
): Promise<string[]> {
  const image = await decode(buffer)
  const written: string[] = []
  try {
    const width = image.get_width()
    const height = image.get_height()
    for (const tier of planTiers(parseDimensions(key)?.width ?? null)) {
      const targetWidth = Math.min(tier, width)
      const resized = resize(
        image,
        targetWidth,
        Math.max(1, Math.round((height * targetWidth) / width)),
        SamplingFilter.Lanczos3
      )
      try {
        const codec = await avifEncoder()
        const avif = codec.encode(
          resized.get_raw_pixels(),
          resized.get_width(),
          resized.get_height(),
          { ...defaultOptions, quality: 50, speed: 8 }
        )
        if (!avif?.length) throw new Error('AVIF encoding failed')
        const avifKey = derivedKey(key, tier, 'avif')
        const webpKey = derivedKey(key, tier, 'webp')
        // Store each buffer before another encode can reuse the WASM heap.
        await store.put(avifKey, Buffer.from(avif), 'image/avif')
        await store.put(
          webpKey,
          Buffer.from(resized.get_bytes_webp()),
          'image/webp'
        )
        written.push(avifKey, webpKey)
      } finally {
        resized.free()
      }
    }
    const tiny = resize(
      image,
      LQIP_WIDTH,
      Math.max(1, Math.round((height * LQIP_WIDTH) / width)),
      SamplingFilter.Lanczos3
    )
    try {
      const markerKey = lqipKey(key)
      await store.put(
        markerKey,
        Buffer.from(tiny.get_bytes_webp()),
        'image/webp'
      )
      written.push(markerKey)
    } finally {
      tiny.free()
    }
    return written
  } finally {
    image.free()
  }
}

export async function processUploadedImage(store: ObjectStore, tmpKey: string) {
  if (!TMP_KEY_PATTERN.test(tmpKey))
    throw new Error(`Not a temporary upload key: ${tmpKey}`)
  const buffer = await store.get(tmpKey)
  const { width, height } = await readOrientedSize(buffer)
  const key = finalKeyFor(tmpKey, width, height)
  await generateDerivatives(store, key, buffer)
  await store.copy(tmpKey, key, contentTypeForKey(key))
  await store.delete(tmpKey)
  return { key, publicUrl: publicUrlFor(key), width, height }
}
