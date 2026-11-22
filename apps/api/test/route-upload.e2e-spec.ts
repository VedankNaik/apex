import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { rides, routes, seedTagTaxonomy, users } from '@apex/db';
import { ridesContract, routesContract } from '@apex/contracts';
import { ElevationProvider, RoutingProvider } from '@api/routing/providers';
import { GpxStorage } from '@api/storage/gpx-storage';
import { FakeGpxStorage } from './support/fake-gpx-storage';
import {
  FakeElevationProvider,
  FakeRoutingProvider,
} from './support/fake-providers';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/**
 * Three points due north along the 73°E meridian, 0.1° apart — 11.12 km per leg
 * on a 6371 km sphere. Climbs 120 m, then drops 40 m.
 */
const NORTHBOUND_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Strava" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>Northbound</name>
    <trkseg>
      <trkpt lat="18.0" lon="73.0"><ele>500</ele></trkpt>
      <trkpt lat="18.1" lon="73.0"><ele>620</ele></trkpt>
      <trkpt lat="18.2" lon="73.0"><ele>580</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;

/** One tag in each of the eight categories — the least an upload must carry. */
const EVERY_CATEGORY = [
  'road-type/ghat-road',
  'surface/good-tarmac',
  'scenery/waterfalls',
  'traffic/moderate',
  'twistiness/very-twisty',
  'fuel-stops/moderate',
  'best-season/post-monsoon',
  'difficulty/challenging',
];

describe('POST /routes', () => {
  let ctx: TestContext;
  const storage = new FakeGpxStorage();
  const elevation = new FakeElevationProvider();
  let cookie: string;

  beforeAll(async () => {
    ctx = await createTestApp({
      customize: (builder) =>
        builder
          .overrideProvider(GpxStorage)
          .useValue(storage)
          .overrideProvider(RoutingProvider)
          .useValue(new FakeRoutingProvider())
          .overrideProvider(ElevationProvider)
          .useValue(elevation),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    storage.objects.clear();
    elevation.reset();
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
    cookie = `apex_session=${ctx.app.get(JwtService).sign({ sub: rider.id })}`;
  });

  const http = () => request(ctx.app.getHttpServer());

  function upload(
    gpx: string | Buffer = NORTHBOUND_GPX,
    tags: string[] = EVERY_CATEGORY,
  ) {
    const req = http()
      .post('/api/v1/routes')
      .set('Cookie', cookie)
      .field('name', 'Tamhini Ghat');
    for (const tag of tags) req.field('tags', tag);
    return req.attach('gpx', Buffer.from(gpx), {
      filename: 'tamhini.gpx',
      contentType: 'application/gpx+xml',
    });
  }

  it('creates the route with computed distance and elevation gain', async () => {
    const response = await upload().field(
      'description',
      'Waterfalls the whole way down',
    );

    expect(response.status).toBe(201);
    const { data } = routesContract.create.responses[201].parse(response.body);
    expect(data).toMatchObject({
      name: 'Tamhini Ghat',
      description: 'Waterfalls the whole way down',
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.0, 18.0],
          [73.0, 18.1],
          [73.0, 18.2],
        ],
      },
      distanceKm: 22.24,
      elevationGainM: 120,
      contributor: { name: 'Asha Rao' },
    });

    const detail = await http().get(`/api/v1/routes/${data.id}`);
    expect(detail.status).toBe(200);
    expect(routesContract.get.responses[200].parse(detail.body).data).toEqual(
      data,
    );
  });

  describe('from a Recording, with its ride date', () => {
    const CLIENT_ID = '6f1c2f0e-3b54-4d8e-9a57-0d2f6a1c9b11';
    const rideLog = async () =>
      ridesContract.list.responses[200].parse(
        (await http().get('/api/v1/rides').set('Cookie', cookie)).body,
      ).data;

    it('logs a Ride of the new route on that date for its contributor', async () => {
      const response = await upload().field('rideDate', '2026-11-01');

      expect(response.status).toBe(201);
      const { data } = routesContract.create.responses[201].parse(
        response.body,
      );
      expect(data.riddenCount).toBe(1);
      expect(await rideLog()).toMatchObject([
        { rideDate: '2026-11-01', route: { id: data.id } },
      ]);
    });

    it('logs no Ride for an upload sent without a ride date', async () => {
      const response = await upload();

      expect(response.status).toBe(201);
      expect(
        routesContract.create.responses[201].parse(response.body).data
          .riddenCount,
      ).toBe(0);
      expect(await rideLog()).toEqual([]);
    });

    it('logs one Ride when the upload is sent again', async () => {
      await upload()
        .field('clientId', CLIENT_ID)
        .field('rideDate', '2026-11-01');
      await upload()
        .field('clientId', CLIENT_ID)
        .field('rideDate', '2026-11-01');

      expect(await rideLog()).toHaveLength(1);
    });

    it('rejects a future ride date with 400 and stores nothing', async () => {
      const response = await upload().field('rideDate', '2999-01-01');

      expect(response.status).toBe(400);
      expect(await ctx.db.select().from(routes)).toHaveLength(0);
      expect(await ctx.db.select().from(rides)).toHaveLength(0);
    });
  });

  describe('with a clientId', () => {
    const CLIENT_ID = '6f1c2f0e-3b54-4d8e-9a57-0d2f6a1c9b11';

    it('returns the same route and stores nothing more when the upload is sent again', async () => {
      const first = await upload().field('clientId', CLIENT_ID);
      const storedAfterFirst = storage.objects.size;
      const again = await upload().field('clientId', CLIENT_ID);

      expect(first.status).toBe(201);
      expect(again.status).toBe(201);
      expect(
        routesContract.create.responses[201].parse(again.body).data,
      ).toEqual(routesContract.create.responses[201].parse(first.body).data);
      expect(await ctx.db.select().from(routes)).toHaveLength(1);
      expect(storage.objects.size).toBe(storedAfterFirst);
    });

    it('makes one route when the same upload arrives twice at once', async () => {
      const responses = await Promise.all([
        upload().field('clientId', CLIENT_ID),
        upload().field('clientId', CLIENT_ID),
      ]);

      expect(responses.map((response) => response.status)).toEqual([201, 201]);
      const [a, b] = responses.map(
        (response) =>
          routesContract.create.responses[201].parse(response.body).data.id,
      );
      expect(a).toBe(b);
      expect(await ctx.db.select().from(routes)).toHaveLength(1);
    });

    it('lets the same ride be uploaded again once its route was deleted', async () => {
      const first = routesContract.create.responses[201].parse(
        (await upload().field('clientId', CLIENT_ID)).body,
      ).data;
      await http().delete(`/api/v1/routes/${first.id}`).set('Cookie', cookie);

      const again = await upload().field('clientId', CLIENT_ID);

      expect(again.status).toBe(201);
      expect(
        routesContract.create.responses[201].parse(again.body).data.id,
      ).not.toBe(first.id);
    });

    it('scopes the clientId to its contributor', async () => {
      const [other] = await ctx.db
        .insert(users)
        .values({
          googleId: 'google-other',
          name: 'Ravi',
          email: 'r@example.com',
        })
        .returning();
      await upload().field('clientId', CLIENT_ID);

      const theirs = await upload()
        .set(
          'Cookie',
          `apex_session=${ctx.app.get(JwtService).sign({ sub: other.id })}`,
        )
        .field('clientId', CLIENT_ID);

      expect(theirs.status).toBe(201);
      expect(await ctx.db.select().from(routes)).toHaveLength(2);
    });

    it('rejects a clientId that is not a UUID', async () => {
      const response = await upload().field('clientId', 'not-a-uuid');

      expect(response.status).toBe(400);
    });
  });

  it('returns the elevation at every point, for the elevation profile', async () => {
    const response = await upload();

    const { data } = routesContract.create.responses[201].parse(response.body);
    expect(data.elevationsM).toEqual([500, 620, 580]);
  });

  it('fills elevation from the lookup for a GPX recorded without it', async () => {
    const response = await upload(
      NORTHBOUND_GPX.replace(/<ele>\d+<\/ele>/g, ''),
    );

    expect(response.status).toBe(201);
    const { data } = routesContract.create.responses[201].parse(response.body);
    expect(data.elevationsM).toEqual([180, 181, 182]);
    expect(data.elevationGainM).toBe(2);
  });

  it('keeps the elevation a GPX recorded without asking the lookup', async () => {
    await upload();

    expect(elevation.requests).toHaveLength(0);
  });

  it('fails with a try-again 502 and saves nothing when the lookup is down', async () => {
    elevation.fail = true;

    const response = await upload(
      NORTHBOUND_GPX.replace(/<ele>\d+<\/ele>/g, ''),
    );

    expect(response.status).toBe(502);
    expect(
      routesContract.create.responses[502].parse(response.body).error.message,
    ).toMatch(/try again/i);
    expect(storage.objects.size).toBe(0);
    expect(await ctx.db.select().from(routes)).toHaveLength(0);
  });

  it('stores the raw GPX and returns its URL', async () => {
    const response = await upload();

    const { data } = routesContract.create.responses[201].parse(response.body);
    const key = `routes/${data.id}.gpx`;
    expect(data.gpxUrl).toBe(`https://storage.test/${key}`);
    expect(storage.objects.get(key)?.toString()).toBe(NORTHBOUND_GPX);
  });

  it('applies the chosen tags by category/value, in taxonomy order', async () => {
    const response = await upload(NORTHBOUND_GPX, [
      'difficulty/challenging',
      ...EVERY_CATEGORY.slice(0, 7),
      'road-type/forest-road',
    ]);

    expect(response.status).toBe(201);
    const { data } = routesContract.create.responses[201].parse(response.body);
    expect(
      data.tags.map(({ categorySlug, slug }) => `${categorySlug}/${slug}`),
    ).toEqual([
      'road-type/ghat-road',
      'road-type/forest-road',
      'surface/good-tarmac',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/very-twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/challenging',
    ]);
  });

  it('rejects an upload missing a tag in some category with 400 and stores nothing', async () => {
    const response = await upload(NORTHBOUND_GPX, [
      'road-type/ghat-road',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/very-twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
    ]);

    expect(response.status).toBe(400);
    expect(
      routesContract.create.responses[400].parse(response.body).error.message,
    ).toBe('Missing tags for: Surface, Difficulty');
    expect(storage.objects.size).toBe(0);
  });

  it('rejects an unknown tag with 400 and stores nothing', async () => {
    const response = await upload(NORTHBOUND_GPX, [
      ...EVERY_CATEGORY,
      'road-type/expressway',
    ]);

    expect(response.status).toBe(400);
    expect(
      routesContract.create.responses[400].parse(response.body).error.message,
    ).toBe('Unknown tags: road-type/expressway');
    expect(storage.objects.size).toBe(0);
  });

  it('emits route.created once the route is saved', async () => {
    const events: unknown[] = [];
    const emitter = ctx.app.get(EventEmitter2);
    const listener = (event: unknown) => events.push(event);
    emitter.on('route.created', listener);

    try {
      const response = await upload();
      const { data } = routesContract.create.responses[201].parse(
        response.body,
      );
      expect(events).toEqual([
        { routeId: data.id, contributorId: data.contributor.id },
      ]);
    } finally {
      emitter.off('route.created', listener);
    }
  });

  it('rejects an anonymous upload with 401', async () => {
    const response = await http()
      .post('/api/v1/routes')
      .field('name', 'Tamhini Ghat')
      .attach('gpx', Buffer.from(NORTHBOUND_GPX), {
        filename: 'tamhini.gpx',
        contentType: 'application/gpx+xml',
      });

    expect(response.status).toBe(401);
    expect(
      routesContract.create.responses[401].parse(response.body).error.code,
    ).toBe('UNAUTHORIZED');
  });

  it('rejects a file over 10 MB with 413', async () => {
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1, ' ');

    const response = await upload(oversized);

    expect(response.status).toBe(413);
    expect(
      routesContract.create.responses[413].parse(response.body).error.code,
    ).toBe('PAYLOAD_TOO_LARGE');
    expect(storage.objects.size).toBe(0);
  });

  it('rejects a file that is not GPX by MIME type with 422', async () => {
    const response = await http()
      .post('/api/v1/routes')
      .set('Cookie', cookie)
      .field('name', 'Tamhini Ghat')
      .attach('gpx', Buffer.from('%PDF-1.7'), {
        filename: 'tamhini.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(422);
    expect(
      routesContract.create.responses[422].parse(response.body).error.message,
    ).toBe('Expected a GPX file, got application/pdf');
  });

  it('accepts GPX labelled application/octet-stream, as browsers send .gpx', async () => {
    const req = http()
      .post('/api/v1/routes')
      .set('Cookie', cookie)
      .field('name', 'Tamhini Ghat');
    for (const tag of EVERY_CATEGORY) req.field('tags', tag);
    const response = await req.attach('gpx', Buffer.from(NORTHBOUND_GPX), {
      filename: 'tamhini.gpx',
      contentType: 'application/octet-stream',
    });

    expect(response.status).toBe(201);
  });

  it('rejects a non-GPX file labelled application/octet-stream with 422', async () => {
    const response = await http()
      .post('/api/v1/routes')
      .set('Cookie', cookie)
      .field('name', 'Tamhini Ghat')
      .attach('gpx', Buffer.from('%PDF-1.7'), {
        filename: 'tamhini.pdf',
        contentType: 'application/octet-stream',
      });

    expect(response.status).toBe(422);
    expect(storage.objects.size).toBe(0);
  });

  it('rejects GPX that is not well-formed XML with 422', async () => {
    const response = await upload('<gpx><trk><trkseg><trkpt lat="18"');

    expect(response.status).toBe(422);
    expect(
      routesContract.create.responses[422].parse(response.body).error.message,
    ).toBe('GPX file is not well-formed XML');
  });

  it('rejects GPX with no track to follow with 422', async () => {
    const response = await upload(
      '<gpx xmlns="http://www.topografix.com/GPX/1/1"><wpt lat="18" lon="73"/></gpx>',
    );

    expect(response.status).toBe(422);
    expect(
      routesContract.create.responses[422].parse(response.body).error.message,
    ).toBe('GPX must contain a track or route with at least two points');
  });

  it('rejects coordinates outside the valid lat/lng range with 422', async () => {
    const response = await upload(
      NORTHBOUND_GPX.replace('lat="18.1"', 'lat="95.0"'),
    );

    expect(response.status).toBe(422);
    expect(
      routesContract.create.responses[422].parse(response.body).error.message,
    ).toBe('GPX point out of range: lon 73, lat 95');
    expect(storage.objects.size).toBe(0);
  });

  it('rejects a missing name with 400', async () => {
    const response = await http()
      .post('/api/v1/routes')
      .set('Cookie', cookie)
      .attach('gpx', Buffer.from(NORTHBOUND_GPX), {
        filename: 'tamhini.gpx',
        contentType: 'application/gpx+xml',
      });

    expect(response.status).toBe(400);
    expect(
      routesContract.create.responses[400].parse(response.body).error.code,
    ).toBe('BAD_REQUEST');
  });
});
