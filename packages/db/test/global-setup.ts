import { Client } from 'pg';
import { adminDatabaseUrl, TEST_DATABASE_URL, testDatabaseName } from './database-url';
import { migrateToLatest } from '@db/migrate';

/**
 * Recreates the test database from scratch and applies every migration, so the
 * suite always runs against exactly what `drizzle-kit generate` produced.
 */
export default async function setup(): Promise<void> {
  const name = testDatabaseName();
  const admin = new Client({ connectionString: adminDatabaseUrl() });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }

  await migrateToLatest(TEST_DATABASE_URL);
}
