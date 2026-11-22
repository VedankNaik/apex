import request from 'supertest';
import { eq } from 'drizzle-orm';
import { routePointsOfInterest, routes, users } from '@apex/db';
import { pointsOfInterestContract } from '@apex/contracts';
import { PointsOfInterestProvider } from '@api/points-of-interest/points-of-interest.provider';
import { FakePointsOfInterestProvider } from './support/fake-providers';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** A line due north along 73°E; 0.01° of longitude here is about 1.06 km. */
const LINE: [number, number][] = [
  [73.0, 18.0],
  [73.0, 18.1],
  [73.0, 18.2],
];

describe('GET /routes/:id/points-of-interest', () => {
  let ctx: TestContext;
  const provider = new FakePointsOfInterestProvider();
  let routeId: string;

  beforeAll(async () => {
    ctx = await createTestApp({
      customize: (builder) =>
        builder.overrideProvider(PointsOfInterestProvider).useValue(provider),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    provider.reset();
    await resetDatabase(ctx.db);
    const [rider] = await ctx.db
      .insert(users)
      .values({
        googleId: 'google-rider',
        name: 'Asha Rao',
        email: 'asha@example.com',
      })
      .returning();
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: rider.id,
        name: 'Varandha Ghat',
        geometry: { type: 'LineString', coordinates: LINE },
        distanceKm: 22.2,
        elevationGainM: 600,
        gpxUrl: 'https://storage.test/gpx/varandha.gpx',
      })
      .returning();
    routeId = route.id;
  });

  const list = (id = routeId) =>
    request(ctx.app.getHttpServer()).get(
      `/api/v1/routes/${id}/points-of-interest`,
    );

  it('lists every kind of place within 2 km of the route, with its name and position', async () => {
    provider.points = [
      { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
      { kind: 'food', name: 'Ghat Misal', position: [73.01, 18.1] },
      { kind: 'stay', name: 'Hilltop Homestay', position: [73.015, 18.15] },
      { kind: 'viewpoint', name: 'Shivthar Point', position: [72.99, 18.19] },
      { kind: 'mechanic', name: null, position: [73.0, 18.19] },
    ];

    const response = await list();

    expect(response.status).toBe(200);
    expect(
      pointsOfInterestContract.list.responses[200].parse(response.body),
    ).toEqual({
      data: [
        { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
        { kind: 'food', name: 'Ghat Misal', position: [73.01, 18.1] },
        { kind: 'stay', name: 'Hilltop Homestay', position: [73.015, 18.15] },
        { kind: 'viewpoint', name: 'Shivthar Point', position: [72.99, 18.19] },
        { kind: 'mechanic', name: null, position: [73.0, 18.19] },
      ],
    });
    expect(provider.requests).toEqual([{ line: LINE, withinM: 2000 }]);
  });

  it('drops places further than 2 km from the route, beside it or past its end', async () => {
    provider.points = [
      { kind: 'fuel', name: 'Beside the road', position: [73.015, 18.1] },
      { kind: 'fuel', name: 'Three km off', position: [73.03, 18.1] },
      { kind: 'food', name: 'Three km past the end', position: [73.0, 18.23] },
    ];

    const response = await list();

    const { data } = pointsOfInterestContract.list.responses[200].parse(
      response.body,
    );
    expect(data.map((point) => point.name)).toEqual(['Beside the road']);
  });

  it("asks the provider once and answers later requests from the route's cache", async () => {
    provider.points = [
      { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
    ];
    await list();
    provider.points = [];

    const again = await list();

    expect(
      pointsOfInterestContract.list.responses[200].parse(again.body).data,
    ).toEqual([
      { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
    ]);
    expect(provider.requests).toHaveLength(1);
  });

  it('asks the provider again once the cached list is over 30 days old', async () => {
    provider.points = [
      { kind: 'fuel', name: 'Old pump', position: [73.005, 18.05] },
    ];
    await list();
    await ctx.db
      .update(routePointsOfInterest)
      .set({ fetchedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(routePointsOfInterest.routeId, routeId));
    provider.points = [
      { kind: 'fuel', name: 'New pump', position: [73.005, 18.05] },
    ];

    const again = await list();

    const { data } = pointsOfInterestContract.list.responses[200].parse(
      again.body,
    );
    expect(data.map((point) => point.name)).toEqual(['New pump']);
    expect(provider.requests).toHaveLength(2);
  });

  it('asks the provider again when the cached list no longer fits the contract', async () => {
    await ctx.db.insert(routePointsOfInterest).values({
      routeId,
      points: [{ kind: 'toilet', name: 'Old kind', position: [73.0, 18.1] }],
    });
    provider.points = [
      { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
    ];

    const response = await list();

    expect(response.status).toBe(200);
    expect(
      pointsOfInterestContract.list.responses[200].parse(response.body).data,
    ).toEqual([
      { kind: 'fuel', name: 'Bharat Petroleum', position: [73.005, 18.05] },
    ]);
  });

  it('asks to try again when the provider fails, and does not cache the failure', async () => {
    provider.fail = true;
    const failed = await list();

    expect(failed.status).toBe(502);
    const { error } = pointsOfInterestContract.list.responses[502].parse(
      failed.body,
    );
    expect(error.message).toBe(
      'Could not load places along this route. Try again.',
    );

    provider.fail = false;
    const retried = await list();
    expect(retried.status).toBe(200);
    pointsOfInterestContract.list.responses[200].parse(retried.body);
  });

  it('is not found for a deleted route', async () => {
    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, routeId));

    const response = await list();

    expect(response.status).toBe(404);
    pointsOfInterestContract.list.responses[404].parse(response.body);
    expect(provider.requests).toEqual([]);
  });

  it('is not found for a route that never existed', async () => {
    const response = await list('00000000-0000-4000-8000-000000000000');

    expect(response.status).toBe(404);
    pointsOfInterestContract.list.responses[404].parse(response.body);
  });
});
