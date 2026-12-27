import { drizzle as overPg } from 'drizzle-orm/node-postgres'
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import pg from 'pg'

export type Db = PgDatabase<PgQueryResultHKT>

/** Connects and brings the tables up to date. */
export async function connect(url: string, migrationsFolder: string): Promise<Db> {
  if (url.startsWith('pglite:')) {
    // For trying things out and for tests. Loaded only when asked for.
    const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
      import('@electric-sql/pglite'),
      import('drizzle-orm/pglite'),
      import('drizzle-orm/pglite/migrator'),
    ])
    const db = drizzle(new PGlite(url.slice('pglite:'.length) || undefined))
    await migrate(db, { migrationsFolder })
    return db
  }
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 30_000 })
  pool.on('error', (e) => console.error('database connection lost:', e.message))
  const db = overPg(pool)
  await migratePg(db, { migrationsFolder })
  return db
}
