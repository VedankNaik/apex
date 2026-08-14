import { resolve } from 'node:path';
import { config } from 'dotenv';

/** `apps/api/test/support` -> repo root. The monorepo keeps a single .env there. */
const repoRoot = resolve(__dirname, '../../../..');

// Without this, only shell-exported vars reach the harness.
config({ path: resolve(repoRoot, '.env'), quiet: true });

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://apex:apex@localhost:5432/apex_test';

/**
 * The API suite gets its own database rather than sharing `@apex/db`'s. Turbo
 * runs both packages' tests in parallel, and that suite drops and recreates its
 * database on every run — sharing one would mean truncating rows out from under
 * a live request.
 */
export const API_TEST_DATABASE_URL =
  process.env.API_TEST_DATABASE_URL ?? deriveApiDatabaseUrl(TEST_DATABASE_URL);

function deriveApiDatabaseUrl(testUrl: string): string {
  const url = new URL(testUrl);
  url.pathname = `${url.pathname}_api`;
  return url.toString();
}

/** Connection string for the maintenance database, used to CREATE/DROP the API test database. */
export function adminDatabaseUrl(): string {
  const url = new URL(API_TEST_DATABASE_URL);
  url.pathname = '/postgres';
  return url.toString();
}

/** Database name the API suite connects to. */
export function apiTestDatabaseName(): string {
  return new URL(API_TEST_DATABASE_URL).pathname.replace(/^\//, '');
}
