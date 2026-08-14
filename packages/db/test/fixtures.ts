import { eq } from 'drizzle-orm';
import {
  routes,
  tagCategories,
  tagValues,
  users,
  type LineStringGeoJson,
  type NewRoute,
} from '@db/schema';
import type { TestDb } from './test-db';

let counter = 0;
const nextId = () => (counter += 1);

/** A short stretch of the Pune–Lonavala old highway, used as default route geometry. */
export const sampleGeometry: LineStringGeoJson = {
  type: 'LineString',
  coordinates: [
    [73.8567, 18.5204],
    [73.6, 18.65],
    [73.4074, 18.7546],
  ],
};

export async function createUser(db: TestDb) {
  const n = nextId();
  const [user] = await db
    .insert(users)
    .values({
      googleId: `google-${n}`,
      name: `Rider ${n}`,
      email: `rider${n}@example.com`,
    })
    .returning();
  return user;
}

/** Creates a tag value, reusing the category if a previous call already made it. */
export async function createTagValue(db: TestDb, slug: string, categorySlug = 'road-type') {
  const [inserted] = await db
    .insert(tagCategories)
    .values({ name: categorySlug, slug: categorySlug })
    .onConflictDoNothing()
    .returning();
  const categoryId =
    inserted?.id ??
    (await db.select().from(tagCategories).where(eq(tagCategories.slug, categorySlug)))[0].id;

  const [value] = await db.insert(tagValues).values({ categoryId, label: slug, slug }).returning();
  return value;
}

export async function createRoute(db: TestDb, overrides: Partial<NewRoute> & { userId: string }) {
  const n = nextId();
  const [route] = await db
    .insert(routes)
    .values({
      name: `Route ${n}`,
      geometry: sampleGeometry,
      distanceKm: 62.4,
      elevationGainM: 540,
      gpxUrl: `https://storage.test/gpx/${n}.gpx`,
      ...overrides,
    })
    .returning();
  return route;
}
