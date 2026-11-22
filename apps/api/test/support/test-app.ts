import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import type { App } from 'supertest/types';
import { createDatabase, createPool, type Database } from '@apex/db';
import { AppModule } from '@api/app.module';
import { configureApp } from '@api/bootstrap';
import { DRIZZLE, PG_POOL } from '@api/database/database.module';
import { API_TEST_DATABASE_URL } from './database-url';

export interface TestContext {
  app: INestApplication<App>;
  /** Same database the app is wired to — for arranging fixtures and asserting writes landed. */
  db: Database;
  close: () => Promise<void>;
}

/**
 * Boots the real `AppModule` against the API test database and applies the same
 * `configureApp` the deployed process uses, so supertest hits the API the way a
 * browser would. `customize` is where a suite swaps a provider — overriding the
 * Google guard, for instance, since the OAuth exchange can't run offline.
 */
export interface TestAppOptions {
  /** Swap a provider or guard — overriding the Google guard, for instance. */
  customize?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  /** Extra modules mounted alongside `AppModule`, for fixtures that exercise a shared guard. */
  imports?: NonNullable<ModuleMetadata['imports']>;
}

export async function createTestApp(
  options: TestAppOptions = {},
): Promise<TestContext> {
  const { customize = (b: TestingModuleBuilder) => b, imports = [] } = options;

  const pool = createPool(API_TEST_DATABASE_URL, { min: 1, max: 4 });
  const db = createDatabase(pool);

  const builder = customize(
    Test.createTestingModule({ imports: [AppModule, ...imports] })
      .overrideProvider(DRIZZLE)
      .useValue(db)
      .overrideProvider(PG_POOL)
      .useValue(pool),
  );

  const moduleRef = await builder.compile();
  const app = configureApp(
    moduleRef.createNestApplication<INestApplication<App>>(),
  );
  await app.init();

  return {
    app,
    db,
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
}

/**
 * Empties every table. Kept in one place so a new table can't be forgotten by
 * one suite and remembered by another.
 */
export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(sql`
    TRUNCATE TABLE "trip_entries", "trips", "route_points_of_interest", "ride_reports", "rides", "reviews", "saved_routes", "route_tags", "routes", "tag_values", "tag_categories", "users" CASCADE
  `);
}
