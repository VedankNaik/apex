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
  type NewRoute,
} from '@apex/db';
import { routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** Pune → Lonavala along the old highway. */
const PUNE_LONAVALA: LineStringGeoJson = {
  type: 'LineString',
  coordinates: [
    [73.8567, 18.5204],
    [73.6, 18.65],
    [73.4074, 18.7546],
  ],
};

describe('Routes', () => {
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
        avatarUrl: 'https://avatars.test/asha.png',
      })
      .returning();
    riderId = rider.id;
  });

  async function createRoute(overrides: Partial<NewRoute> = {}) {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: riderId,
        name: 'Old Mumbai–Pune highway',
        geometry: PUNE_LONAVALA,
        distanceKm: 62.4,
        elevationGainM: 540,
        gpxUrl: 'https://storage.test/gpx/old-highway.gpx',
        ...overrides,
      })
      .returning();
    return route;
  }

  /** Applies seeded tags, each named `category/value` since value slugs repeat across categories. */
  async function tagRoute(routeId: string, ...tags: string[]) {
    for (const tag of tags) {
      const [categorySlug, slug] = tag.split('/');
      const [value] = await ctx.db
        .select({ id: tagValues.id })
        .from(tagValues)
        .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
        .where(
          and(eq(tagCategories.slug, categorySlug), eq(tagValues.slug, slug)),
        );
      await ctx.db.insert(routeTags).values({ routeId, tagValueId: value.id });
    }
  }

  const names = (body: { data: { name: string }[] }) =>
    body.data.map((route) => route.name);

  const http = () => request(ctx.app.getHttpServer());

  describe('GET /routes', () => {
    it('lists routes with geometry, distance, elevation and contributor', async () => {
      await createRoute({ description: 'Ghat section after Khandala' });

      const response = await http().get('/api/v1/routes');

      expect(response.status).toBe(200);
      const body = routesContract.list.responses[200].parse(response.body);
      expect(body.meta).toEqual({ total: 1, limit: 50, offset: 0 });
      expect(body.data).toHaveLength(1);
      expect(body.data[0]).toMatchObject({
        name: 'Old Mumbai–Pune highway',
        description: 'Ghat section after Khandala',
        geometry: {
          type: 'LineString',
          coordinates: [
            [73.8567, 18.5204],
            [73.6, 18.65],
            [73.4074, 18.7546],
          ],
        },
        distanceKm: 62.4,
        elevationGainM: 540,
        gpxUrl: 'https://storage.test/gpx/old-highway.gpx',
        tags: [],
        contributor: {
          name: 'Asha Rao',
          avatarUrl: 'https://avatars.test/asha.png',
        },
      });
    });

    it('pages through routes newest first with limit and offset', async () => {
      await createRoute({
        name: 'Amboli Ghat',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      await createRoute({
        name: 'Malshej Ghat',
        createdAt: new Date('2026-02-01T00:00:00Z'),
      });
      await createRoute({
        name: 'Tamhini Ghat',
        createdAt: new Date('2026-03-01T00:00:00Z'),
      });

      const response = await http()
        .get('/api/v1/routes')
        .query({ limit: 2, offset: 1 });

      expect(response.status).toBe(200);
      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Malshej Ghat', 'Amboli Ghat']);
      expect(body.meta).toEqual({ total: 3, limit: 2, offset: 1 });
    });

    it('leaves out soft-deleted routes', async () => {
      await createRoute({ name: 'Amboli Ghat' });
      await createRoute({ name: 'Removed route', deletedAt: new Date() });

      const response = await http().get('/api/v1/routes');

      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Amboli Ghat']);
      expect(body.meta.total).toBe(1);
    });

    it('keeps only routes crossing the bbox viewport', async () => {
      await createRoute({ name: 'Old Mumbai–Pune highway' });
      await createRoute({
        name: 'Chikmagalur loop',
        geometry: {
          type: 'LineString',
          coordinates: [
            [75.7747, 13.3161],
            [75.7202, 13.39],
          ],
        },
      });

      const response = await http()
        .get('/api/v1/routes')
        .query({ bbox: '73.3,18.3,74.0,18.9' });

      expect(response.status).toBe(200);
      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Old Mumbai–Pune highway']);
      expect(body.meta.total).toBe(1);
    });

    it('leaves out routes whose extent covers the bbox but whose line misses it', async () => {
      await createRoute({
        name: 'Diagonal past the viewport',
        geometry: {
          type: 'LineString',
          coordinates: [
            [72.0, 18.0],
            [75.0, 21.0],
          ],
        },
      });

      const response = await http()
        .get('/api/v1/routes')
        .query({ bbox: '73.3,18.3,74.0,18.9' });

      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual([]);
    });

    it('rejects a malformed bbox with 400', async () => {
      const response = await http()
        .get('/api/v1/routes')
        .query({ bbox: '73.3,18.3,74.0' });

      expect(response.status).toBe(400);
      expect(
        routesContract.list.responses[400].parse(response.body).error.code,
      ).toBe('BAD_REQUEST');
    });

    it('accepts tags in the bracketed tags[] form', async () => {
      const tamhini = await createRoute({ name: 'Tamhini Ghat' });
      await tagRoute(tamhini.id, 'road-type/ghat-road');
      await createRoute({ name: 'Expressway' });

      const response = await http()
        .get('/api/v1/routes')
        .query('tags[]=ghat-road');

      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Tamhini Ghat']);
    });

    it("keeps only one contributor's routes with contributorId", async () => {
      await createRoute({ name: 'Amboli Ghat' });
      const [other] = await ctx.db
        .insert(users)
        .values({
          googleId: 'google-other',
          name: 'Kabir Shah',
          email: 'kabir@example.com',
        })
        .returning();
      await createRoute({ name: 'Malshej Ghat', userId: other.id });

      const response = await http()
        .get('/api/v1/routes')
        .query({ contributorId: other.id });

      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Malshej Ghat']);
    });

    it('keeps only routes carrying every requested tag', async () => {
      const tamhini = await createRoute({ name: 'Tamhini Ghat' });
      await tagRoute(
        tamhini.id,
        'road-type/ghat-road',
        'twistiness/very-twisty',
      );
      const varandha = await createRoute({ name: 'Varandha Ghat' });
      await tagRoute(varandha.id, 'road-type/ghat-road');
      await createRoute({ name: 'Expressway' });

      const response = await http()
        .get('/api/v1/routes')
        .query('tags=ghat-road&tags=very-twisty');

      expect(response.status).toBe(200);
      const body = routesContract.list.responses[200].parse(response.body);
      expect(names(body)).toEqual(['Tamhini Ghat']);
      expect(body.meta.total).toBe(1);
      expect(body.data[0].tags).toEqual([
        expect.objectContaining({
          label: 'Ghat road',
          slug: 'ghat-road',
          categorySlug: 'road-type',
        }),
        expect.objectContaining({
          label: 'Very twisty',
          slug: 'very-twisty',
          categorySlug: 'twistiness',
        }),
      ]);
    });
  });

  describe('GET /routes/:id', () => {
    it('returns the route with its geometry and tags', async () => {
      const route = await createRoute({ name: 'Tamhini Ghat' });
      await tagRoute(route.id, 'road-type/ghat-road', 'scenery/waterfalls');

      const response = await http().get(`/api/v1/routes/${route.id}`);

      expect(response.status).toBe(200);
      const { data } = routesContract.get.responses[200].parse(response.body);
      expect(data).toMatchObject({
        id: route.id,
        name: 'Tamhini Ghat',
        geometry: {
          type: 'LineString',
          coordinates: [
            [73.8567, 18.5204],
            [73.6, 18.65],
            [73.4074, 18.7546],
          ],
        },
        distanceKm: 62.4,
        elevationGainM: 540,
        contributor: { id: riderId, name: 'Asha Rao' },
      });
      expect(data.tags.map((tag) => tag.label)).toEqual([
        'Ghat road',
        'Waterfalls',
      ]);
    });

    it('returns 404 for an unknown id', async () => {
      const response = await http().get(
        '/api/v1/routes/00000000-0000-4000-8000-000000000000',
      );

      expect(response.status).toBe(404);
      expect(
        routesContract.get.responses[404].parse(response.body).error.code,
      ).toBe('NOT_FOUND');
    });

    it('returns 404 for a soft-deleted route', async () => {
      const route = await createRoute({ deletedAt: new Date() });

      const response = await http().get(`/api/v1/routes/${route.id}`);

      expect(response.status).toBe(404);
      expect(
        routesContract.get.responses[404].parse(response.body).error.code,
      ).toBe('NOT_FOUND');
    });

    it('rejects an id that is not a UUID with 400', async () => {
      const response = await http().get('/api/v1/routes/not-a-uuid');

      expect(response.status).toBe(400);
      expect(
        routesContract.get.responses[400].parse(response.body).error.code,
      ).toBe('BAD_REQUEST');
    });
  });
});
