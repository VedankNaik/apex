import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { routes } from '@db/schema';
import { createRoute, createUser, sampleGeometry } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

beforeEach(() => resetDatabase(db));

afterAll(close);

describe('route geometry', () => {
  it('round-trips a GeoJSON LineString through PostGIS', async () => {
    const user = await createUser(db);
    const created = await createRoute(db, { userId: user.id });

    const [found] = await db.select().from(routes).where(eq(routes.id, created.id));

    expect(found.geometry).toEqual(sampleGeometry);
  });
});
