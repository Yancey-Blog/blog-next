import { AsyncLocalStorage } from 'node:async_hooks'

import type { drizzle } from 'drizzle-orm/postgres-js'

import type * as schema from './schema'

type Database = ReturnType<typeof drizzle<typeof schema>>
export const databaseRequest = new AsyncLocalStorage<{
  db?: Database
  close: () => Promise<void>
}>()
