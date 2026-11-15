import { env } from 'cloudflare:workers'

// Hyperdrive connection strings belong to the current request. Never memoize one.
export function workerConnectionString(): string {
  return env.HYPERDRIVE.connectionString
}
