import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  reviews,
  rideReports,
  rides,
  routePointsOfInterest,
  routeTags,
  routes,
  tagCategories,
  tagValues,
  tripEntries,
  trips,
  users,
} from '@db/schema';
import { createRoute, createTagValue, createUser } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

const FOREIGN_KEY_VIOLATION = '23503';
const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';

/** Drizzle wraps driver errors, so the SQLSTATE sits somewhere down the `cause` chain. */
function sqlState(error: unknown): string | undefined {
  let current: unknown = error;
  while (current instanceof Error) {
    const code = (current as Error & { code?: unknown }).code;
    if (typeof code === 'string') return code;
    current = current.cause;
  }
  return undefined;
}

/** Asserts the query fails with a specific Postgres SQLSTATE rather than any error at all. */
async function expectSqlState(query: Promise<unknown>, code: string): Promise<void> {
  const error = await query.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  expect(error, 'expected the query to be rejected').not.toBeNull();
  expect(sqlState(error)).toBe(code);
}

beforeEach(() => resetDatabase(db));

afterAll(close);

describe('user identity', () => {
  it('rejects a second account for the same Google id', async () => {
    const user = await createUser(db);

    await expectSqlState(
      db.insert(users).values({
        googleId: user.googleId,
        name: 'Impostor',
        email: 'impostor@example.com',
      }),
      UNIQUE_VIOLATION,
    );
  });
});

describe('foreign keys', () => {
  it('rejects a route whose contributor does not exist', async () => {
    await expectSqlState(
      createRoute(db, { userId: '00000000-0000-0000-0000-000000000000' }),
      FOREIGN_KEY_VIOLATION,
    );
  });

  it('refuses to delete a contributor who still owns routes', async () => {
    const user = await createUser(db);
    await createRoute(db, { userId: user.id });

    await expectSqlState(db.delete(users).where(eq(users.id, user.id)), FOREIGN_KEY_VIOLATION);
  });

  it('rejects a tag on a route that does not exist', async () => {
    const tagValue = await createTagValue(db, 'ghat-road');

    await expectSqlState(
      db.insert(routeTags).values({
        routeId: '00000000-0000-0000-0000-000000000000',
        tagValueId: tagValue.id,
      }),
      FOREIGN_KEY_VIOLATION,
    );
  });

  it('drops a route tag when the route row is removed', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    const tagValue = await createTagValue(db, 'ghat-road');
    await db.insert(routeTags).values({ routeId: route.id, tagValueId: tagValue.id });

    await db.delete(routes).where(eq(routes.id, route.id));

    expect(await db.select().from(routeTags)).toHaveLength(0);
  });

  it('refuses to delete a tag value still applied to a route', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    const tagValue = await createTagValue(db, 'ghat-road');
    await db.insert(routeTags).values({ routeId: route.id, tagValueId: tagValue.id });

    await expectSqlState(
      db.delete(tagValues).where(eq(tagValues.id, tagValue.id)),
      FOREIGN_KEY_VIOLATION,
    );
  });
});

describe('tag taxonomy uniqueness', () => {
  it('rejects two categories with the same slug', async () => {
    await db.insert(tagCategories).values({ name: 'Surface', slug: 'surface' });

    await expectSqlState(
      db.insert(tagCategories).values({ name: 'Surface again', slug: 'surface' }),
      UNIQUE_VIOLATION,
    );
  });

  it('rejects two values with the same slug inside one category', async () => {
    const value = await createTagValue(db, 'ghat-road');

    await expectSqlState(
      db.insert(tagValues).values({
        categoryId: value.categoryId,
        label: 'Ghat road (dup)',
        slug: value.slug,
      }),
      UNIQUE_VIOLATION,
    );
  });

  it('allows the same slug in two different categories', async () => {
    await createTagValue(db, 'forest', 'road-type');
    const scenery = await createTagValue(db, 'forest', 'scenery');

    expect(scenery.slug).toBe('forest');
  });
});

describe('reviews', () => {
  it('rejects a second review by the same Member of the same route', async () => {
    const owner = await createUser(db);
    const rider = await createUser(db);
    const route = await createRoute(db, { userId: owner.id });
    await db.insert(reviews).values({ userId: rider.id, routeId: route.id, rating: 4 });

    await expectSqlState(
      db.insert(reviews).values({ userId: rider.id, routeId: route.id, rating: 2 }),
      UNIQUE_VIOLATION,
    );
  });

  it.each([0, 6, -1])('rejects a rating of %i', async (rating) => {
    const owner = await createUser(db);
    const rider = await createUser(db);
    const route = await createRoute(db, { userId: owner.id });

    await expectSqlState(
      db.insert(reviews).values({ userId: rider.id, routeId: route.id, rating }),
      CHECK_VIOLATION,
    );
  });

  it.each([1, 5])('accepts a rating of %i', async (rating) => {
    const owner = await createUser(db);
    const rider = await createUser(db);
    const route = await createRoute(db, { userId: owner.id });

    await db.insert(reviews).values({ userId: rider.id, routeId: route.id, rating });

    expect(await db.select().from(reviews)).toHaveLength(1);
  });
});

describe('ride reports', () => {
  async function createRide() {
    const rider = await createUser(db);
    const route = await createRoute(db, { userId: rider.id });
    const [ride] = await db
      .insert(rides)
      .values({ userId: rider.id, routeId: route.id, rideDate: '2026-11-01' })
      .returning();
    return ride;
  }

  it('rejects a second report on the same Ride', async () => {
    const ride = await createRide();
    await db.insert(rideReports).values({ rideId: ride.id, text: 'Clear road.' });

    await expectSqlState(
      db.insert(rideReports).values({ rideId: ride.id, text: 'Fog.' }),
      UNIQUE_VIOLATION,
    );
  });

  it.each(['', 'a'.repeat(501)])('rejects text of %#', async (text) => {
    const ride = await createRide();

    await expectSqlState(db.insert(rideReports).values({ rideId: ride.id, text }), CHECK_VIOLATION);
  });

  it('accepts 500 characters', async () => {
    const ride = await createRide();

    await db.insert(rideReports).values({ rideId: ride.id, text: 'a'.repeat(500) });

    expect(await db.select().from(rideReports)).toHaveLength(1);
  });

  it('drops the report when its Ride is deleted', async () => {
    const ride = await createRide();
    await db.insert(rideReports).values({ rideId: ride.id, text: 'Gravel.' });

    await db.delete(rides).where(eq(rides.id, ride.id));

    expect(await db.select().from(rideReports)).toHaveLength(0);
  });
});

describe('route points of interest', () => {
  beforeEach(() => resetDatabase(db));

  const FUEL = [
    { kind: 'fuel', name: 'Bharat Petroleum', position: [73.0, 18.0] as [number, number] },
  ];

  it('rejects a second cached list for the same route', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    await db.insert(routePointsOfInterest).values({ routeId: route.id, points: FUEL });

    await expectSqlState(
      db.insert(routePointsOfInterest).values({ routeId: route.id, points: [] }),
      UNIQUE_VIOLATION,
    );
  });

  it('drops the cached list when its route row is removed', async () => {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    await db.insert(routePointsOfInterest).values({ routeId: route.id, points: FUEL });

    await db.delete(routes).where(eq(routes.id, route.id));

    expect(await db.select().from(routePointsOfInterest)).toHaveLength(0);
  });
});

describe('trip entries', () => {
  beforeEach(() => resetDatabase(db));

  async function createTripWithRoute() {
    const user = await createUser(db);
    const route = await createRoute(db, { userId: user.id });
    const [trip] = await db
      .insert(trips)
      .values({ userId: user.id, name: 'Konkan weekend' })
      .returning();
    return { trip, route };
  }

  it('rejects two Routes in the same place on the same day', async () => {
    const { trip, route } = await createTripWithRoute();
    await db
      .insert(tripEntries)
      .values({ tripId: trip.id, routeId: route.id, day: 1, position: 0 });

    await expectSqlState(
      db.insert(tripEntries).values({ tripId: trip.id, routeId: route.id, day: 1, position: 0 }),
      UNIQUE_VIOLATION,
    );
  });

  it('rejects day 0', async () => {
    const { trip, route } = await createTripWithRoute();

    await expectSqlState(
      db.insert(tripEntries).values({ tripId: trip.id, routeId: route.id, day: 0, position: 0 }),
      CHECK_VIOLATION,
    );
  });

  it('drops the entries when their Trip is deleted', async () => {
    const { trip, route } = await createTripWithRoute();
    await db
      .insert(tripEntries)
      .values({ tripId: trip.id, routeId: route.id, day: 1, position: 0 });

    await db.delete(trips).where(eq(trips.id, trip.id));

    expect(await db.select().from(tripEntries)).toHaveLength(0);
  });
});
