import app, {
  VinextCachedResponse as CachedResponse,
  VinextUncachedResponse as UncachedResponse
} from '@vinext/cloudflare/cache/cdn-adapter.worker'

import { databaseRequest } from '../lib/db/request'

// Scope database sockets to this invocation. Streaming rendering keeps the
// connection alive until the response completes, then releases it to Supabase.
function withDatabase(
  fn: () => Promise<Response>,
  ctx: { waitUntil(promise: Promise<unknown>): void }
) {
  const state = { close: async () => {} }
  return databaseRequest.run(state, async () => {
    try {
      const response = await fn()
      if (!response.body) {
        await state.close()
        return response
      }
      const stream = new TransformStream()
      ctx.waitUntil(
        response.body.pipeTo(stream.writable).finally(() => state.close())
      )
      return new Response(stream.readable, response)
    } catch (error) {
      await state.close()
      throw error
    }
  })
}
export default {
  fetch(
    request: Request,
    env: unknown,
    ctx: { waitUntil(promise: Promise<unknown>): void }
  ) {
    return withDatabase(() => app.fetch(request, env, ctx), ctx)
  }
}
export class VinextCachedResponse extends CachedResponse {
  override fetch(request: Request) {
    return withDatabase(() => super.fetch(request), this.ctx)
  }
}
export class VinextUncachedResponse extends UncachedResponse {
  override fetch(request: Request) {
    return withDatabase(() => super.fetch(request), this.ctx)
  }
}
