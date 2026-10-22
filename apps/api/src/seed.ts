// The monorepo keeps a single .env at the root; shell-exported vars still win.
// Loaded before any import, since `@apex/db` opens its pool from DATABASE_URL.
try {
  process.loadEnvFile(`${__dirname}/../../../.env`);
} catch {
  // No .env — production sets the environment directly.
}
// Same fallback as `db:migrate` and `db:seed`, so all three hit the same database.
process.env.DATABASE_URL ??= 'postgresql://apex:apex@localhost:5432/apex';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { pool } from '@apex/db';
import { RouteSeeder } from './seed/route-seeder';
import { SeedModule } from './seed/seed.module';

/** `pnpm seed`: writes the tag taxonomy and the seed routes. Safe to re-run. */
async function seed() {
  const app = await NestFactory.createApplicationContext(SeedModule);
  try {
    const count = await app.get(RouteSeeder).seed();
    Logger.log(`Seeded ${count} routes.`, 'Seed');
  } finally {
    await app.close();
    // The shared pool outlives the Nest context; left open it keeps the process alive.
    await pool.end();
  }
}

void seed();
