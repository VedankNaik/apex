import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { asc } from 'drizzle-orm';
import { routes } from '@db/schema';
import { kmFrom, withinKmOf, type LonLatPoint } from '@db/query';
import { createUser } from './fixtures';
import { openTestDb, resetDatabase } from './test-db';

const { db, close } = openTestDb();

afterAll(close);

/** A short east–west line `northDegrees` due north of the point; 0.09° of latitude is about 10 km. */
async function lineNorthOf([lon, lat]: LonLatPoint, northDegrees: number, name: string) {
  const user = await createUser(db);
  await db.insert(routes).values({
    userId: user.id,
    name,
    geometry: {
      type: 'LineString',
      coordinates: [
        [lon - 0.01, lat + northDegrees],
        [lon + 0.01, lat + northDegrees],
      ],
    },
    distanceKm: 2,
    elevationGainM: 0,
    gpxUrl: `https://storage.test/gpx/${name}.gpx`,
  });
}

async function namesWithin(point: LonLatPoint, km: number) {
  const rows = await db
    .select({ name: routes.name, km: kmFrom(routes.geometry, point) })
    .from(routes)
    .where(withinKmOf(routes.geometry, point, km))
    .orderBy(asc(kmFrom(routes.geometry, point)));
  return rows.map(({ name, km }) => ({ name, km: Math.round(km) }));
}

describe('within km of a point', () => {
  beforeEach(() => resetDatabase(db));

  it('keeps lines within the distance and measures how close each comes', async () => {
    const pune: LonLatPoint = [73.8567, 18.5204];
    await lineNorthOf(pune, 0.45, 'About 50 km north');
    await lineNorthOf(pune, 0.09, 'About 10 km north');
    await lineNorthOf(pune, 1.0, 'About 111 km north');

    expect(await namesWithin(pune, 100)).toEqual([
      { name: 'About 10 km north', km: 10 },
      { name: 'About 50 km north', km: 50 },
    ]);
  });

  it('keeps a line just inside the distance due north near the equator', async () => {
    // A degree of latitude is about 110.6 km here, less than a degree of longitude.
    const nearEquator: LonLatPoint = [77, 1];
    await lineNorthOf(nearEquator, 0.9, 'About 99.5 km north');

    expect(await namesWithin(nearEquator, 100)).toEqual([{ name: 'About 99.5 km north', km: 100 }]);
  });
});
