export function workerConnectionString(): string {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not defined')
  return process.env.DATABASE_URL
}
