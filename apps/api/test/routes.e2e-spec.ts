import request from 'supertest';
import { routes, users, type LineStringGeoJson, type NewRoute } from '@apex/db';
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
  });
});
