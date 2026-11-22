import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { createDatabase, createPool, type Database } from '@db/client';
import { TEST_DATABASE_URL } from './database-url';

export type TestDb = Database;

/**
 * Opens a pool against the already-migrated test database. Call `close` in an
 * `afterAll` hook so vitest can exit cleanly.
 */
export function openTestDb(): { db: TestDb; pool: Pool; close: () => Promise<void> } {
  const pool = createPool(TEST_DATABASE_URL, { max: 4 });
  return {
    db: createDatabase(pool),
    pool,
    close: () => pool.end(),
  };
}

/**
 * Empties every table. Kept in one place so a new table can't be forgotten by
 * one suite and remembered by another.
 */
export async function resetDatabase(db: TestDb): Promise<void> {
  await db.execute(sql`
    TRUNCATE TABLE "trip_entries", "trips", "route_points_of_interest", "ride_reports", "rides", "reviews", "saved_routes", "route_tags", "routes", "tag_values", "tag_categories", "users" CASCADE
  `);
}
