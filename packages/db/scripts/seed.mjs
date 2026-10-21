// Seeds the static tag taxonomy into the database at DATABASE_URL. Idempotent,
// so it is safe to run after every migrate. Runs against the built package —
// `pnpm db:seed` builds first.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import db from '../dist/index.js';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..');

// The monorepo keeps a single .env at the root; shell-exported vars still win.
config({ path: join(repoRoot, '.env'), quiet: true });

// Same fallback as drizzle.config.ts, so `db:migrate` and `db:seed` hit the same database.
const url = process.env.DATABASE_URL ?? 'postgresql://apex:apex@localhost:5432/apex';

const pool = db.createPool(url, { min: 1, max: 1 });
try {
  await db.seedTagTaxonomy(db.createDatabase(pool));
  console.log(`Seeded ${db.tagTaxonomy.length} tag categories.`);
} finally {
  await pool.end();
}
