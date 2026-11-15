import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@jsquash/avif/codec/enc/avif_enc.wasm?module', async () => {
  const { readFileSync } = await import('node:fs')
  const { createRequire } = await import('node:module')
  const require = createRequire(import.meta.url)
  return {
    default: new WebAssembly.Module(
      readFileSync(require.resolve('@jsquash/avif/codec/enc/avif_enc.wasm'))
    )
  }
})
import type { ObjectStore } from '@/lib/images/process'
import {
  generateDerivatives,
  readOrientedSize,
  processUploadedImage
} from '@/lib/images/process.workers'

describe('Workers image codecs', () => {
  it('honours camera EXIF orientation', async () => {
    const jpeg = await sharp({
      create: { width: 80, height: 40, channels: 3, background: 'red' }
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer()
    expect(await readOrientedSize(jpeg)).toEqual({ width: 40, height: 80 })
  })

  it('stores decodable AVIF/WebP derivatives and writes the completion marker last', async () => {
    const input = await sharp({
      create: { width: 80, height: 40, channels: 4, background: '#204060' }
    })
      .png()
      .toBuffer()
    const objects = new Map<string, { body: Buffer; type: string }>()
    const store: ObjectStore = {
      get: async () => input,
      put: async (key, body, type) => {
        objects.set(key, { body, type })
      },
      copy: vi.fn(),
      delete: vi.fn()
    }
    const keys = await generateDerivatives(store, 'fixture_80x40.png', input)
    expect(keys.at(-1)).toMatch(/lqip\.webp$/)
    expect(keys).toHaveLength(3)
    for (const [key, { body, type }] of objects) {
      const metadata = await sharp(body).metadata()
      expect(metadata.width).toBe(key.endsWith('lqip.webp') ? 24 : 80)
      expect(type).toBe(key.endsWith('.avif') ? 'image/avif' : 'image/webp')
    }
  })

  it('rejects arbitrary object keys before reading storage', async () => {
    const get = vi.fn()
    await expect(
      processUploadedImage({ get } as unknown as ObjectStore, 'original.png')
    ).rejects.toThrow('Not a temporary')
    expect(get).not.toHaveBeenCalled()
  })
})
