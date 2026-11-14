import request from 'supertest';
import { routes, users } from '@apex/db';
import { contributorsContract, routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('GET /contributors/:id', () => {
  let ctx: TestContext;
  let contributorId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    const [contributor] = await ctx.db
      .insert(users)
      .values({
        googleId: 'google-asha',
        name: 'Asha Rao',
        email: 'asha@example.com',
        avatarUrl: 'https://photos.test/asha.png',
      })
      .returning();
    contributorId = contributor.id;
  });

  async function createRoute(name: string, deletedAt: Date | null = null) {
    await ctx.db.insert(routes).values({
      userId: contributorId,
      name,
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.4, 18.45],
          [73.43, 18.48],
        ],
      },
      distanceKm: 4.6,
      elevationGainM: 210,
      gpxUrl: 'https://storage.test/routes/tamhini.gpx',
      deletedAt,
    });
  }

  const http = () => request(ctx.app.getHttpServer());
  const lookup = (id: string) => http().get(`/api/v1/contributors/${id}`);

  it('returns name, avatar and live route count, without the email', async () => {
    await createRoute('Tamhini Ghat');
    await createRoute('Mulshi Loop');

    const response = await lookup(contributorId);

    expect(response.status).toBe(200);
    expect(
      contributorsContract.get.responses[200].parse(response.body),
    ).toEqual({
      data: {
        id: contributorId,
        name: 'Asha Rao',
        avatarUrl: 'https://photos.test/asha.png',
        routeCount: 2,
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('asha@example.com');
  });

  it('leaves deleted routes out of the count', async () => {
    await createRoute('Tamhini Ghat');
    await createRoute('Mulshi Loop', new Date());

    const response = await lookup(contributorId);

    expect(
      contributorsContract.get.responses[200].parse(response.body).data
        .routeCount,
    ).toBe(1);
  });

  it('counts zero for a contributor with no live routes', async () => {
    await createRoute('Mulshi Loop', new Date());

    const response = await lookup(contributorId);

    expect(response.status).toBe(200);
    expect(
      contributorsContract.get.responses[200].parse(response.body).data
        .routeCount,
    ).toBe(0);
  });

  it('lists only live routes, newest first, through the routes list', async () => {
    await createRoute('Tamhini Ghat');
    await createRoute('Mulshi Loop', new Date());
    await createRoute('Sinhagad Climb');

    const response = await http().get(
      `/api/v1/routes?contributorId=${contributorId}`,
    );

    expect(
      routesContract.list.responses[200]
        .parse(response.body)
        .data.map((route) => route.name),
    ).toEqual(['Sinhagad Climb', 'Tamhini Ghat']);
  });

  it('returns 404 for an unknown contributor', async () => {
    const response = await lookup('00000000-0000-4000-8000-000000000000');

    expect(response.status).toBe(404);
    expect(
      contributorsContract.get.responses[404].parse(response.body).error.code,
    ).toBe('NOT_FOUND');
  });

  it('returns 400 for an id that is not a UUID', async () => {
    const response = await lookup('not-a-uuid');

    expect(response.status).toBe(400);
  });
});
