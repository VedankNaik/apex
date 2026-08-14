import { join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase, createPool } from './client';

/** Absolute path to the generated migration folder, resolved from this package's location. */
export const migrationsFolder = join(__dirname, '..', 'migrations');

/**
 * Applies every pending migration to the given database and closes the connection.
 * Used by the test harness and by the deploy pipeline.
 */
export async function migrateToLatest(connectionString: string): Promise<void> {
  const pool = createPool(connectionString, { min: 1, max: 1 });
  try {
    await migrate(createDatabase(pool), { migrationsFolder });
  } finally {
    await pool.end();
  }
}
