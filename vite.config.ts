import { cloudflare } from '@cloudflare/vite-plugin'
import { workersCacheCdnAdapter } from '@vinext/cloudflare/cache/workers-cache-cdn-adapter'
import vinext from 'vinext'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  let rscManager: { isScanBuild: boolean } | undefined
  return {
    define:
      mode === 'production'
        ? {
            'process.env.NEXT_PUBLIC_APP_URL': JSON.stringify(
              'https://www.yanceyleo.com'
            )
          }
        : {},
    resolve: {
      alias: [
        { find: /^@cf-wasm\/photon$/, replacement: '@cf-wasm/photon/workerd' },
        {
          find: '@/lib/db/connection',
          replacement: new URL(
            './lib/db/connection.workers.ts',
            import.meta.url
          ).pathname
        },
        {
          find: '@/lib/images/process',
          replacement: new URL(
            './lib/images/process.workers.ts',
            import.meta.url
          ).pathname
        }
      ]
    },
    plugins: [
      vinext({ cache: { cdn: workersCacheCdnAdapter() } }),
      cloudflare({
        viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] }
      }),
      {
        name: 'blog-worker-database-lifecycle',
        enforce: 'post',
        configResolved(config) {
          rscManager = config.plugins.find(
            (plugin) => plugin.name === 'rsc:minimal'
          )?.api?.manager
        },
        transform(code, id) {
          if (rscManager?.isScanBuild) return
          if (!id.includes('virtual:cloudflare/worker-entry')) return
          console.log(
            'Wrapping Worker gateway and cache response database lifecycle'
          )
          const entry = JSON.stringify(
            new URL('./worker/index.ts', import.meta.url).pathname
          )
          return (
            code
              .replace('export default mod.default ?? {};', '')
              .replace(
                /export\s*\{\s*VinextCachedResponse,\s*VinextUncachedResponse\s*\}\s*from\s*[^;]+;/g,
                ''
              ) +
            `\nexport { default, VinextCachedResponse, VinextUncachedResponse } from ${entry};\n`
          )
        }
      }
    ]
  }
})
