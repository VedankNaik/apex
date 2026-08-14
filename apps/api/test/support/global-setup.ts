import { Client } from 'pg';
import { migrateToLatest } from '@apex/db';
import {
  adminDatabaseUrl,
  apiTestDatabaseName,
  API_TEST_DATABASE_URL,
} from './database-url';

/**
 * Recreates the API test database from scratch and applies every migration, so
 * the suite always runs against exactly what `drizzle-kit generate` produced.
 */
export default async function setup(): Promise<void> {
  const name = apiTestDatabaseName();
  const admin = new Client({ connectionString: adminDatabaseUrl() });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }

  await migrateToLatest(API_TEST_DATABASE_URL);
}
