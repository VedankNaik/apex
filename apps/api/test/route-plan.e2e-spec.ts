import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { users } from '@apex/db';
import { routesContract } from '@apex/contracts';
import { ElevationProvider, RoutingProvider } from '@api/routing/providers';
import { GpxStorage } from '@api/storage/gpx-storage';
import {
  FakeElevationProvider,
  FakeRoutingProvider,
} from './support/fake-providers';
import { FakeGpxStorage } from './support/fake-gpx-storage';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('POST /routes/plan', () => {
  let ctx: TestContext;
  const storage = new FakeGpxStorage();
  const routing = new FakeRoutingProvider();
  const elevation = new FakeElevationProvider();
  let cookie: string;

  beforeAll(async () => {
    ctx = await createTestApp({
      customize: (builder) =>
        builder
          .overrideProvider(GpxStorage)
          .useValue(storage)
          .overrideProvider(RoutingProvider)
          .useValue(routing)
          .overrideProvider(ElevationProvider)
          .useValue(elevation),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    storage.objects.clear();
    routing.reset();
    elevation.reset();
    await resetDatabase(ctx.db);
    const [rider] = await ctx.db
      .insert(users)
      .values({
        googleId: 'google-rider',
        name: 'Asha Rao',
        email: 'asha@example.com',
      })
      .returning();
    cookie = `apex_session=${ctx.app.get(JwtService).sign({ sub: rider.id })}`;
  });

  const plan = (body: unknown, signedIn = true) => {
    const req = request(ctx.app.getHttpServer()).post('/api/v1/routes/plan');
    if (signedIn) req.set('Cookie', cookie);
    return req.send(body as object);
  };

  const WAYPOINTS = [
    [73.0, 18.0],
    [73.0, 18.2],
  ];

  it('returns the road-following path with distance, climb and elevation', async () => {
    routing.path = [
      [73.0, 18.0],
      [73.0, 18.1],
      [73.0, 18.2],
    ];

    const response = await plan({ waypoints: WAYPOINTS });

    expect(response.status).toBe(200);
    const { data } = routesContract.plan.responses[200].parse(response.body);
    expect(data).toMatchObject({
      geometry: { type: 'LineString', coordinates: routing.path },
      distanceKm: 22.24,
      elevationGainM: 2,
      elevationsM: [180, 181, 182],
    });
    expect(routing.requests).toEqual([WAYPOINTS]);
  });

  it('generates a GPX and stores it', async () => {
    const response = await plan({ waypoints: WAYPOINTS });

    const { data } = routesContract.plan.responses[200].parse(response.body);
    expect(storage.objects.size).toBe(1);
    const [[key, gpx]] = [...storage.objects];
    expect(data.gpxUrl).toBe(`https://storage.test/${key}`);
    expect(gpx.toString()).toContain(
      '<trkpt lat="18.2" lon="73"><ele>182</ele>',
    );
  });

  it('fails with a try-again 502 and stores nothing when routing is down', async () => {
    routing.fail = true;

    const response = await plan({ waypoints: WAYPOINTS });

    expect(response.status).toBe(502);
    expect(
      routesContract.plan.responses[502].parse(response.body).error.message,
    ).toMatch(/try again/i);
    expect(storage.objects.size).toBe(0);
  });

  it('fails with a try-again 502 and stores nothing when elevation is down', async () => {
    elevation.fail = true;

    const response = await plan({ waypoints: WAYPOINTS });

    expect(response.status).toBe(502);
    expect(storage.objects.size).toBe(0);
  });

  it('rejects fewer than two waypoints with 400', async () => {
    const response = await plan({ waypoints: [[73.0, 18.0]] });

    expect(response.status).toBe(400);
    expect(routing.requests).toHaveLength(0);
  });

  it('rejects more than 25 waypoints with 400', async () => {
    const response = await plan({
      waypoints: Array.from({ length: 26 }, (_, i) => [73 + i / 100, 18]),
    });

    expect(response.status).toBe(400);
  });

  it('rejects a waypoint outside WGS 84 range with 400', async () => {
    const response = await plan({
      waypoints: [
        [73.0, 18.0],
        [73.0, 91],
      ],
    });

    expect(response.status).toBe(400);
  });

  it('turns an anonymous rider away with 401', async () => {
    const response = await plan({ waypoints: WAYPOINTS }, false);

    expect(response.status).toBe(401);
    expect(routing.requests).toHaveLength(0);
  });
});
