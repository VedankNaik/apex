import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { users } from '@apex/db';
import { routesContract } from '@apex/contracts';
import { LinkExpander } from '@api/link-import/link-expander';
import { ElevationProvider, RoutingProvider } from '@api/routing/providers';
import { GpxStorage } from '@api/storage/gpx-storage';
import {
  FakeElevationProvider,
  FakeLinkExpander,
  FakeRoutingProvider,
} from './support/fake-providers';
import { FakeGpxStorage } from './support/fake-gpx-storage';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** Pune to Lonavala, as Google writes it: names in the path, coordinates in `data`. */
const LONG_LINK =
  'https://www.google.com/maps/dir/Pune,+Maharashtra/Lonavala,+Maharashtra/@18.6,73.6,10z/data=!4m14!4m13!1m5!1m1!1s0x3bc2bf2e67461101:0x828d43bf9d9ee343!2m2!1d73.8567437!2d18.5204303!1m5!1m1!1s0x3bc2a0d6a8f0a0a9:0x5d2d2d1f9d9d9d9d!2m2!1d73.4061!2d18.7557!3e0';

const UNREADABLE = "Couldn't read this link, try drawing it instead.";
const SINGLE_PLACE =
  'This link is a single place. Paste a directions link with at least two places.';

describe('POST /routes/import-link', () => {
  let ctx: TestContext;
  const storage = new FakeGpxStorage();
  const routing = new FakeRoutingProvider();
  const elevation = new FakeElevationProvider();
  const expander = new FakeLinkExpander();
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
          .useValue(elevation)
          .overrideProvider(LinkExpander)
          .useValue(expander),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    storage.objects.clear();
    routing.reset();
    elevation.reset();
    expander.reset();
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

  const importLink = (body: unknown, signedIn = true) => {
    const req = request(ctx.app.getHttpServer()).post(
      '/api/v1/routes/import-link',
    );
    if (signedIn) req.set('Cookie', cookie);
    return req.send(body as object);
  };

  const errorMessage = (body: unknown) =>
    routesContract.importLink.responses[422].parse(body).error.message;

  it('routes the places of a long directions link and returns the planned route', async () => {
    const response = await importLink({ url: LONG_LINK });

    expect(response.status).toBe(200);
    const { data } = routesContract.importLink.responses[200].parse(
      response.body,
    );
    expect(routing.requests).toEqual([
      [
        [73.8567437, 18.5204303],
        [73.4061, 18.7557],
      ],
    ]);
    expect(data.geometry.coordinates).toEqual([
      [73.8567437, 18.5204303],
      [73.4061, 18.7557],
    ]);
    expect(data.elevationsM).toEqual([185, 188]);
    expect(storage.objects.size).toBe(1);
    const [[, gpx]] = [...storage.objects];
    expect(gpx.toString()).toContain(
      '<trkpt lat="18.7557" lon="73.4061"><ele>188</ele>',
    );
    expect(data.gpxUrl).toMatch(/^https:\/\/storage\.test\/plans\/.+\.gpx$/);
  });

  it('reads coordinates written straight into the path, with a middle stop', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/dir/18.52,73.85/18.6,73.7/18.75,73.4/@18.6,73.6,10z',
    });

    expect(response.status).toBe(200);
    expect(routing.requests).toEqual([
      [
        [73.85, 18.52],
        [73.7, 18.6],
        [73.4, 18.75],
      ],
    ]);
  });

  it('reads an origin, destination and waypoints from an api=1 link', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/dir/?api=1&origin=18.52,73.85&destination=18.75,73.4&waypoints=18.6,73.7|18.7,73.5',
    });

    expect(response.status).toBe(200);
    expect(routing.requests).toEqual([
      [
        [73.85, 18.52],
        [73.7, 18.6],
        [73.5, 18.7],
        [73.4, 18.75],
      ],
    ]);
  });

  it('expands a short link on the server, then reads the long link', async () => {
    expander.expansions.set('https://maps.app.goo.gl/AbC123', LONG_LINK);

    const response = await importLink({
      url: 'https://maps.app.goo.gl/AbC123',
    });

    expect(response.status).toBe(200);
    expect(expander.requests).toEqual(['https://maps.app.goo.gl/AbC123']);
    expect(routing.requests).toEqual([
      [
        [73.8567437, 18.5204303],
        [73.4061, 18.7557],
      ],
    ]);
  });

  it('does not expand a long link', async () => {
    await importLink({ url: LONG_LINK });

    expect(expander.requests).toEqual([]);
  });

  it('rejects a link to a single place with a clear message', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/place/Pune,+Maharashtra/@18.52,73.85,12z',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(SINGLE_PLACE);
    expect(routing.requests).toHaveLength(0);
  });

  it('rejects a directions link with only one place as a single place', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/dir//Pune,+Maharashtra/@18.52,73.85,12z',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(SINGLE_PLACE);
  });

  it('rejects a short link that expands to a single place', async () => {
    expander.expansions.set(
      'https://maps.app.goo.gl/Place1',
      'https://www.google.com/maps/place/Pune/@18.52,73.85,12z',
    );

    const response = await importLink({
      url: 'https://maps.app.goo.gl/Place1',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(SINGLE_PLACE);
  });

  it('fails with the draw-instead message when a place has no readable coordinates', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/dir/Pune/Lonavala/@18.6,73.6,10z',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(UNREADABLE);
    expect(routing.requests).toHaveLength(0);
  });

  it('fails instead of guessing when the coordinates do not match the places', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/dir/Pune/Lonavala/Khopoli/@18.6,73.6,10z/data=!2m2!1d73.85!2d18.52!2m2!1d73.4!2d18.75',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(UNREADABLE);
  });

  it('fails with the draw-instead message for a link that is not Google Maps', async () => {
    const response = await importLink({
      url: 'https://example.com/maps/dir/18.52,73.85/18.75,73.4',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(UNREADABLE);
  });

  it('fails with the draw-instead message for a Google link of an unknown format', async () => {
    const response = await importLink({
      url: 'https://www.google.com/maps/somethingnew/18.52,73.85/18.75,73.4',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(UNREADABLE);
  });

  it('fails with the draw-instead message when a short link cannot be expanded', async () => {
    const response = await importLink({
      url: 'https://maps.app.goo.gl/Dead00',
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(UNREADABLE);
  });

  it('fails with a try-again 502 when the expander is down', async () => {
    expander.fail = true;

    const response = await importLink({
      url: 'https://maps.app.goo.gl/AbC123',
    });

    expect(response.status).toBe(502);
    expect(
      routesContract.importLink.responses[502].parse(response.body).error
        .message,
    ).toMatch(/try again/i);
  });

  it('rejects more places than a route may have', async () => {
    const places = Array.from(
      { length: 26 },
      (_, i) => `${18 + i / 100},73.8`,
    ).join('/');

    const response = await importLink({
      url: `https://www.google.com/maps/dir/${places}/@18.6,73.6,10z`,
    });

    expect(response.status).toBe(422);
    expect(errorMessage(response.body)).toBe(
      'A route can have at most 25 places. Shorten the route or draw it instead.',
    );
  });

  it('fails with a try-again 502 and stores nothing when routing is down', async () => {
    routing.fail = true;

    const response = await importLink({ url: LONG_LINK });

    expect(response.status).toBe(502);
    expect(storage.objects.size).toBe(0);
  });

  it('rejects a body with no link with 400', async () => {
    const response = await importLink({ url: '  ' });

    expect(response.status).toBe(400);
  });

  it('turns an anonymous rider away with 401', async () => {
    const response = await importLink({ url: LONG_LINK }, false);

    expect(response.status).toBe(401);
    expect(routing.requests).toHaveLength(0);
  });
});
