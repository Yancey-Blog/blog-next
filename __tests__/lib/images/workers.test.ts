import sharp from 'sharp'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ObjectStore } from '@/lib/images/process'
import { processUploadedImage } from '@/lib/images/process.workers'

const { info, input } = vi.hoisted(() => ({ info: vi.fn(), input: vi.fn() }))
vi.mock('cloudflare:workers', () => ({ env: { IMAGES: { info, input } } }))

const UUID = '12345678-1234-1234-1234-123456789abc'
const tmpKey = `tmp/${UUID}.jpeg`

function storeFor(body: Buffer) {
  return {
    get: vi.fn(async () => body),
    put: vi.fn<ObjectStore['put']>(),
    copy: vi.fn<ObjectStore['copy']>(),
    delete: vi.fn<ObjectStore['delete']>()
  }
}

beforeEach(() => {
  info.mockReset()
  input.mockReset()
})

describe('Workers image processing', () => {
  it('uses the original dimensions and delegates all variants of a large photo', async () => {
    const jpeg = await sharp({
      create: { width: 7846, height: 5884, channels: 3, background: 'red' }
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer()
    const store = storeFor(jpeg)
    const transform = vi.fn(({ width }: ImageTransform) => ({
      async output({ format }: ImageOutputOptions) {
        return {
          response: () =>
            new Response(String(width), { headers: { 'content-type': format } })
        }
      }
    }))
    info.mockResolvedValue({ format: 'image/jpeg', width: 7846, height: 5884 })
    input.mockReturnValue({ transform })

    const key = `${UUID}_5884x7846.jpeg`
    await expect(processUploadedImage(store, tmpKey)).resolves.toEqual({
      key,
      publicUrl: `https://static.yancey.app/${key}`,
      width: 5884,
      height: 7846
    })
    expect(store.get).toHaveBeenCalledWith(tmpKey, 20 * 1024 * 1024)
    expect(transform.mock.calls.map(([options]) => options.width)).toEqual([
      2400, 1440, 960, 480, 480, 960, 1440, 2400, 24
    ])
    expect(store.put.mock.calls.map(([name]) => name).sort()).toEqual(
      ['w480', 'w960', 'w1440', 'w2400']
        .flatMap((tier) => [
          `_derived/${key}/${tier}.avif`,
          `_derived/${key}/${tier}.webp`
        ])
        .concat(`_derived/${key}/lqip.webp`)
        .sort()
    )
    expect(store.put.mock.calls.at(-1)?.[0]).toBe(`_derived/${key}/lqip.webp`)
    expect(store.copy).toHaveBeenCalledWith(tmpKey, key, 'image/jpeg')
    expect(store.copy.mock.invocationCallOrder[0]).toBeGreaterThan(
      store.put.mock.invocationCallOrder.at(-1)!
    )
    expect(store.delete).toHaveBeenCalledWith(tmpKey)
  })

  it('publishes all WebP tiers when Cloudflare substitutes JPEG for AVIF', async () => {
    const store = storeFor(Buffer.alloc(0))
    info.mockResolvedValue({ format: 'image/jpeg', width: 4032, height: 3024 })
    input.mockReturnValue({
      transform: ({ width }: ImageTransform) => ({
        async output({ format }: ImageOutputOptions) {
          const type =
            format === 'image/avif' && width === 1440 ? 'image/jpeg' : format
          return {
            response: () =>
              new Response('image', { headers: { 'content-type': type } })
          }
        }
      })
    })

    const key = `webp-only-${UUID}_4032x3024.jpeg`
    await expect(processUploadedImage(store, tmpKey)).resolves.toMatchObject({
      key,
      publicUrl: `https://static.yancey.app/${key}`
    })
    expect(store.put.mock.calls.map(([name, , type]) => [name, type])).toEqual(
      ['w480', 'w960', 'w1440', 'w2400', 'lqip'].map((name) => [
        `_derived/${key}/${name}.webp`,
        'image/webp'
      ])
    )
    expect(store.copy).toHaveBeenCalledWith(tmpKey, key, 'image/jpeg')
    expect(store.delete).toHaveBeenCalledWith(tmpKey)
  })

  it('keeps the staged original when a required variant fails', async () => {
    info.mockResolvedValue({ format: 'image/jpeg', width: 80, height: 40 })
    input.mockReturnValue({
      transform: () => ({
        output: vi.fn().mockRejectedValue(new Error('Transform unavailable'))
      })
    })
    const store = storeFor(Buffer.alloc(0))

    await expect(processUploadedImage(store, tmpKey)).rejects.toThrow(
      'Transform unavailable'
    )
    expect(store.copy).not.toHaveBeenCalled()
    expect(store.delete).not.toHaveBeenCalled()
  })

  it('rejects arbitrary object keys before reading storage', async () => {
    const store = storeFor(Buffer.alloc(0))
    await expect(processUploadedImage(store, 'original.png')).rejects.toThrow(
      'Not a temporary'
    )
    expect(store.get).not.toHaveBeenCalled()
  })
})
