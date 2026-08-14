import { resolve } from 'node:path';
import { config } from 'dotenv';

/** `packages/db/test` -> repo root. The monorepo keeps a single .env there. */
const repoRoot = resolve(__dirname, '../../..');

// Without this, only shell-exported vars reach the harness.
config({ path: resolve(repoRoot, '.env'), quiet: true });

/**
 * Integration tests run against a dedicated database so they never touch the
 * dev database that `docker compose up` provisions.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://apex:apex@localhost:5432/apex_test';

/** Connection string for the maintenance database, used to CREATE/DROP the test database. */
export function adminDatabaseUrl(testUrl = TEST_DATABASE_URL): string {
  const url = new URL(testUrl);
  url.pathname = '/postgres';
  return url.toString();
}

/** Database name the test suite connects to. */
export function testDatabaseName(testUrl = TEST_DATABASE_URL): string {
  return new URL(testUrl).pathname.replace(/^\//, '');
}
