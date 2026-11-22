import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { routes, trips } from '@db/schema';
import { createRoute, createUser } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

beforeEach(() => resetDatabase(db));

afterAll(close);

async function updatedAtOf(table: 'routes' | 'users' | 'trips', id: string): Promise<Date> {
  // `execute` bypasses drizzle's column mapping, so timestamps arrive as strings.
  const { rows } = await db.execute<{ updated_at: string }>(
    sql`SELECT updated_at FROM ${sql.identifier(table)} WHERE id = ${id}`,
  );
  return new Date(rows[0].updated_at);
}

describe('updated_at', () => {
  it('starts out matching created_at', async () => {
    const user = await createUser(db);

    expect(user.updatedAt).toEqual(user.createdAt);
  });

  it('advances when a route is updated through drizzle', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });

    await db.update(routes).set({ name: 'Tamhini Ghat' }).where(eq(routes.id, route.id));

    expect((await updatedAtOf('routes', route.id)).getTime()).toBeGreaterThan(
      route.updatedAt.getTime(),
    );
  });

  it('advances even when a row is written with raw SQL', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });

    await db.execute(sql`UPDATE "routes" SET "name" = 'Renamed' WHERE id = ${route.id}`);

    expect((await updatedAtOf('routes', route.id)).getTime()).toBeGreaterThan(
      route.updatedAt.getTime(),
    );
  });

  it('advances on every table that carries the base columns', async () => {
    const user = await createUser(db);

    await db.execute(sql`UPDATE "users" SET "name" = 'Renamed' WHERE id = ${user.id}`);

    expect((await updatedAtOf('users', user.id)).getTime()).toBeGreaterThan(
      user.updatedAt.getTime(),
    );
  });

  it('advances when a Trip is renamed', async () => {
    const user = await createUser(db);
    const [trip] = await db
      .insert(trips)
      .values({ userId: user.id, name: 'Konkan weekend' })
      .returning();

    await db.update(trips).set({ name: 'Konkan long weekend' }).where(eq(trips.id, trip.id));

    expect((await updatedAtOf('trips', trip.id)).getTime()).toBeGreaterThan(
      trip.updatedAt.getTime(),
    );
  });
});
