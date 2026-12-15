import { env } from 'cloudflare:workers'
import { orientation } from 'exifr'

import {
  contentTypeForKey,
  derivedKey,
  finalKeyFor,
  lqipKey,
  LQIP_WIDTH,
  planTiers,
  publicUrlFor,
  TMP_KEY_PATTERN
} from './derivatives'
import type { ObjectStore } from './process'

export const IMAGE_UPLOAD_MAX_BYTES = 20 * 1024 * 1024

/** The Images binding decodes and encodes outside the Worker's CPU budget. */
export async function processUploadedImage(store: ObjectStore, tmpKey: string) {
  if (!TMP_KEY_PATTERN.test(tmpKey)) {
    throw new Error(`Not a temporary upload key: ${tmpKey}`)
  }

  const original = await store.get(tmpKey, IMAGE_UPLOAD_MAX_BYTES)
  // Give each transform its own stream backed by the same compressed bytes.
  const input = () =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(original)
        controller.close()
      }
    })
  const info = await env.IMAGES.info(input())
  if (!('width' in info) || info.format !== contentTypeForKey(tmpKey)) {
    throw new Error(
      'The uploaded file is not a valid JPEG or PNG of the selected type'
    )
  }

  // Metadata contains encoded dimensions. Images applies EXIF orientation when
  // transforming, so use the displayed dimensions for the S3 key and tiers.
  const exif = await orientation(original).catch(() => undefined)
  const transposed = exif !== undefined && exif >= 5 && exif <= 8
  const width = transposed ? info.height : info.width
  const height = transposed ? info.width : info.height
  const key = finalKeyFor(tmpKey, width, height)

  async function write(
    outputKey: string,
    outputWidth: number,
    format: 'image/avif' | 'image/webp',
    quality: number
  ) {
    const result = await env.IMAGES.input(input())
      .transform({ width: outputWidth, fit: 'contain' })
      .output({ format, quality, anim: false })
    const response = result.response()
    if (!response.ok || response.headers.get('content-type') !== format) {
      throw new Error(`Could not generate ${format} at ${outputWidth}px`)
    }
    await store.put(
      outputKey,
      Buffer.from(await response.arrayBuffer()),
      format
    )
  }

  for (const tier of planTiers(width)) {
    await write(derivedKey(key, tier, 'avif'), tier, 'image/avif', 50)
    await write(derivedKey(key, tier, 'webp'), tier, 'image/webp', 80)
  }
  await write(lqipKey(key), LQIP_WIDTH, 'image/webp', 30)
  await store.copy(tmpKey, key, contentTypeForKey(key))
  await store.delete(tmpKey)
  return { key, publicUrl: publicUrlFor(key), width, height }
}
