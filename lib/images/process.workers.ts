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
  const tiers = planTiers(width)

  async function readVariant(
    outputWidth: number,
    format: 'image/avif' | 'image/webp',
    quality: number
  ): Promise<Buffer | null> {
    const result = await env.IMAGES.input(input())
      .transform({ width: outputWidth, fit: 'contain' })
      .output({ format, quality, anim: false })
    const response = result.response()
    if (!response.ok || response.headers.get('content-type') !== format) {
      await response.body?.cancel()
      return null
    }
    const body = Buffer.from(await response.arrayBuffer())
    return body.length ? body : null
  }

  // Images can return a different format for an AVIF request. Try the largest
  // tier first and advertise AVIF only when every responsive tier exists.
  const avif = new Map<number, Buffer>()
  for (const tier of [...tiers].reverse()) {
    const body = await readVariant(tier, 'image/avif', 50).catch(() => null)
    if (!body) {
      avif.clear()
      break
    }
    avif.set(tier, body)
  }
  const key = finalKeyFor(tmpKey, width, height, { webpOnly: avif.size === 0 })

  async function writeWebp(
    outputKey: string,
    outputWidth: number,
    quality: number
  ) {
    const body = await readVariant(outputWidth, 'image/webp', quality)
    if (!body) {
      throw new Error(`Could not generate image/webp at ${outputWidth}px`)
    }
    await store.put(outputKey, body, 'image/webp')
  }

  for (const [tier, body] of avif) {
    await store.put(derivedKey(key, tier, 'avif'), body, 'image/avif')
  }
  for (const tier of tiers) {
    await writeWebp(derivedKey(key, tier, 'webp'), tier, 80)
  }
  await writeWebp(lqipKey(key), LQIP_WIDTH, 30)
  await store.copy(tmpKey, key, contentTypeForKey(key))
  await store.delete(tmpKey)
  return { key, publicUrl: publicUrlFor(key), width, height }
}
