// Folds the hand-written SQL in `sql/` into the generated first migration.
// drizzle-kit knows nothing about extensions or triggers, so without this step a
// regenerated 0000 would silently drop PostGIS and every updated_at trigger.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDir = join(packageRoot, 'migrations');
const sqlDir = join(packageRoot, 'sql');

const [firstMigration] = readdirSync(migrationsDir)
  .filter((file) => file.endsWith('.sql'))
  .sort();

if (!firstMigration) {
  throw new Error('No migration found — run `pnpm db:generate` first.');
}

const path = join(migrationsDir, firstMigration);
const body = readFileSync(path, 'utf8');
const header = readFileSync(join(sqlDir, '00-extensions.sql'), 'utf8');
const footer = readFileSync(join(sqlDir, '99-updated-at-triggers.sql'), 'utf8');

if (body.includes('CREATE EXTENSION IF NOT EXISTS postgis')) {
  console.log(`${firstMigration} already composed — nothing to do.`);
  process.exit(0);
}

writeFileSync(path, `${header}${body}\n--> statement-breakpoint\n${footer}`);
console.log(`Composed ${firstMigration} with PostGIS extension and updated_at triggers.`);
