// Gives the browser tests a fresh database: drops and recreates it, applies every
// migration, then seeds the tag taxonomy and the seed routes (which also puts
// their GPX files in object storage). Runs before the API starts.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import apexDb from '@apex/db';

const url = process.env.DATABASE_URL;
const name = url && new URL(url).pathname.replace(/^\//, '');
// This script drops the database it is pointed at.
if (!name?.endsWith('_e2e')) {
  throw new Error(
    `Refusing to reset "${name}": the browser tests' database name must end in _e2e.`,
  );
}

const adminUrl = new URL(url);
adminUrl.pathname = '/postgres';
const admin = new pg.Client({ connectionString: adminUrl.toString() });
await admin.connect();
try {
  await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${name}"`);
} finally {
  await admin.end();
}

await apexDb.migrateToLatest(url);

const seed = fileURLToPath(new URL('../../api/dist/seed.js', import.meta.url));
const result = spawnSync(process.execPath, [seed], { stdio: 'inherit', env: process.env });
if (result.status !== 0) throw new Error('Seeding the browser test database failed.');
