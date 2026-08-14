import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

/** Pool sizing from ADR-0009 — shared by the app and by any script that opens its own pool. */
export const poolDefaults: PoolConfig = {
  min: 2,
  max: 10,
  idleTimeoutMillis: 30_000,
};

export function createPool(
  connectionString: string | undefined = process.env.DATABASE_URL,
  overrides: PoolConfig = {},
): Pool {
  return new Pool({ ...poolDefaults, connectionString, ...overrides });
}

export function createDatabase(pool: Pool): Database {
  return drizzle(pool, { schema });
}

/** The application-wide pool and client, wired to `DATABASE_URL`. */
export const pool = createPool();
export const db = createDatabase(pool);
