import request from 'supertest';
import { and, eq } from 'drizzle-orm';
import {
  routes,
  routeTags,
  seedTagTaxonomy,
  tagCategories,
  tagValues,
  users,
  type LineStringGeoJson,
} from '@apex/db';
import { routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** Pune, the rider's point in every test: `lon,lat`. */
const PUNE = '73.8567,18.5204';

/** 0.09° of latitude is about 10 km here; 0.045° about 5 km. */
const line = (...coordinates: [number, number][]): LineStringGeoJson => ({
  type: 'LineString',
  coordinates,
});

/** Runs west to east 10 km north of Pune, starting about 140 km away. */
const PASSES_10_KM_NORTH = line(
  [72.5, 18.6104],
  [73.8567, 18.6104],
  [75.2, 18.6104],
);
/** Starts 5 km south of Pune and heads away south. */
const STARTS_5_KM_SOUTH = line([73.8567, 18.4754], [73.8567, 17.5]);
/** Starts 60 km north of Pune and heads away north. */
const STARTS_60_KM_NORTH = line([73.8567, 19.0629], [73.8567, 19.5]);
/** Nagpur, about 600 km away. */
const NAGPUR = line([79.0882, 21.1458], [79.2, 21.2]);

describe('Routes near a point', () => {
  let ctx: TestContext;
  let riderId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedTagTaxonomy(ctx.db);
    const [rider] = await ctx.db
      .insert(users)
      .values({
        googleId: 'google-rider',
        name: 'Asha Rao',
        email: 'asha@example.com',
      })
      .returning();
    riderId = rider.id;
  });

  async function createRoute(
    name: string,
    geometry: LineStringGeoJson,
    deleted = false,
  ) {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: riderId,
        name,
        geometry,
        distanceKm: 50,
        elevationGainM: 300,
        gpxUrl: `https://storage.test/gpx/${encodeURIComponent(name)}.gpx`,
        deletedAt: deleted ? new Date() : null,
      })
      .returning();
    return route;
  }

  async function tagRoute(routeId: string, categorySlug: string, slug: string) {
    const [value] = await ctx.db
      .select({ id: tagValues.id })
      .from(tagValues)
      .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
      .where(
        and(eq(tagCategories.slug, categorySlug), eq(tagValues.slug, slug)),
      );
    await ctx.db.insert(routeTags).values({ routeId, tagValueId: value.id });
  }

  const listNear = (query: Record<string, string | number | string[]>) =>
    request(ctx.app.getHttpServer()).get('/api/v1/routes').query(query);

  const nearest = (body: { data: { name: string; awayKm?: number }[] }) =>
    body.data.map(({ name, awayKm }) => ({ name, awayKm }));

  it('lists routes passing within the radius, nearest first, with how far each is', async () => {
    await createRoute('Passes 10 km north', PASSES_10_KM_NORTH);
    await createRoute('Starts 60 km north', STARTS_60_KM_NORTH);
    await createRoute('Starts 5 km south', STARTS_5_KM_SOUTH);
    await createRoute('Nagpur loop', NAGPUR);

    const response = await listNear({ near: PUNE, radiusKm: 100 });

    expect(response.status).toBe(200);
    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([
      { name: 'Starts 5 km south', awayKm: 5 },
      { name: 'Passes 10 km north', awayKm: 10 },
      { name: 'Starts 60 km north', awayKm: 60 },
    ]);
    expect(body.meta.total).toBe(3);
  });

  it('counts a route as near when any part of its line passes close, not just its start', async () => {
    await createRoute('Passes 10 km north', PASSES_10_KM_NORTH);

    const response = await listNear({ near: PUNE, radiusKm: 25 });

    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([{ name: 'Passes 10 km north', awayKm: 10 }]);
  });

  it('leaves out routes beyond a smaller radius', async () => {
    await createRoute('Starts 5 km south', STARTS_5_KM_SOUTH);
    await createRoute('Starts 60 km north', STARTS_60_KM_NORTH);

    const response = await listNear({ near: PUNE, radiusKm: 50 });

    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([{ name: 'Starts 5 km south', awayKm: 5 }]);
    expect(body.meta.total).toBe(1);
  });

  it('searches 100 km when no radius is given', async () => {
    await createRoute('Starts 60 km north', STARTS_60_KM_NORTH);
    await createRoute('Nagpur loop', NAGPUR);

    const response = await listNear({ near: PUNE });

    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([{ name: 'Starts 60 km north', awayKm: 60 }]);
  });

  it('combines with the tag filters', async () => {
    const twisty = await createRoute('Passes 10 km north', PASSES_10_KM_NORTH);
    await tagRoute(twisty.id, 'twistiness', 'twisty');
    await createRoute('Starts 5 km south', STARTS_5_KM_SOUTH);

    const response = await listNear({
      near: PUNE,
      radiusKm: 100,
      tags: ['twisty'],
    });

    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([{ name: 'Passes 10 km north', awayKm: 10 }]);
  });

  it('leaves out deleted routes', async () => {
    await createRoute('Starts 5 km south', STARTS_5_KM_SOUTH, true);

    const response = await listNear({ near: PUNE, radiusKm: 100 });

    const body = routesContract.list.responses[200].parse(response.body);
    expect(body.data).toEqual([]);
  });

  it('gives no distance on a listing without a point', async () => {
    await createRoute('Starts 5 km south', STARTS_5_KM_SOUTH);

    const response = await listNear({});

    const body = routesContract.list.responses[200].parse(response.body);
    expect(nearest(body)).toEqual([
      { name: 'Starts 5 km south', awayKm: undefined },
    ]);
  });

  it.each([
    ['a radius that is not offered', { near: PUNE, radiusKm: 30 }],
    ['a point with one number', { near: '73.8567', radiusKm: 100 }],
    ['a latitude out of range', { near: '73.8567,95', radiusKm: 100 }],
  ])('rejects %s', async (_case, query) => {
    const response = await listNear(query);

    expect(response.status).toBe(400);
    routesContract.list.responses[400].parse(response.body);
  });
});
