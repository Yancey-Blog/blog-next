import { createWorkersCacheConfig } from '@vinext/cloudflare/cache/config'
import { bindings, defineConfig, defineWorker } from 'cf/config'

const cache = await createWorkersCacheConfig()

export default defineConfig({
  accountId: 'e901fe1b11b510971ce1df4c3b38a82c',
  worker: defineWorker({
    ...cache,
    name: 'blog-next',
    entrypoint: 'vinext/server/fetch-handler',
    compatibilityDate: '2026-11-14',
    compatibilityFlags: ['nodejs_compat'],
    domains: ['yanceyleo.com', 'www.yanceyleo.com', 'meiji.yanceyleo.com'],
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      logs: { enabled: true, headSamplingRate: 0.1 },
      traces: { enabled: true, headSamplingRate: 0.1 }
    },
    assets: {
      htmlHandling: 'none',
      notFoundHandling: 'none',
      runWorkerFirst: ['/*', '!/_next/static/*', '!/*/_next/static/*']
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      HYPERDRIVE: bindings.hyperdrive({
        id: '6ffc631d34e545c0b5ba8662eb215602'
      }),
      ADMIN_EMAILS: bindings.secret(),
      ALGOLIA_ADMIN_API_KEY: bindings.secret(),
      APPLE_CLIENT_ID: bindings.secret(),
      APPLE_KEY_ID: bindings.secret(),
      APPLE_PRIVATE_KEY: bindings.secret(),
      APPLE_TEAM_ID: bindings.secret(),
      AWS_ACCESS_KEY_ID: bindings.secret(),
      AWS_REGION: bindings.secret(),
      AWS_S3_BUCKET_NAME: bindings.secret(),
      AWS_SECRET_ACCESS_KEY: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      DATABASE_URL: bindings.secret(),
      GITHUB_CLIENT_ID: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      HIKKI_CLOUDKIT_CONTAINER_ID: bindings.secret(),
      HIKKI_CLOUDKIT_ENV: bindings.secret(),
      HIKKI_CLOUDKIT_KEY_ID: bindings.secret(),
      HIKKI_CLOUDKIT_PRIVATE_KEY_BASE64: bindings.secret(),
      NEXT_PUBLIC_ALGOLIA_SEARCH_API_KEY: bindings.secret(),
      NEXT_PUBLIC_ALGOLIA_SEARCH_APP_ID: bindings.secret(),
      NEXT_PUBLIC_ALGOLIA_SEARCH_INDEX_NAME: bindings.secret(),
      NEXT_PUBLIC_APP_URL: bindings.secret(),
      NEXT_PUBLIC_DISQUS_SHORTNAME: bindings.secret(),
      NEXT_PUBLIC_GA_KEY: bindings.secret(),
      NEXT_PUBLIC_SENTRY_DSN: bindings.secret(),
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: bindings.secret(),
      OPENAI_PRIVATE_KEY: bindings.secret(),
      VAPID_PRIVATE_KEY: bindings.secret(),
      VAPID_SUBJECT: bindings.secret(),
      WORKER_RUNTIME: bindings.text('cloudflare')
    }
  })
})
