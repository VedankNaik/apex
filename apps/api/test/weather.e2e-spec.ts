import request from 'supertest';
import { eq } from 'drizzle-orm';
import { routes, users } from '@apex/db';
import { weatherContract } from '@apex/contracts';
import { WeatherProvider } from '@api/weather/weather.provider';
import { FakeWeatherProvider } from './support/fake-providers';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** Due north along 73°E; 0.4° long, so its halfway point is the vertex at 18.2°N. */
const LINE: [number, number][] = [
  [73.0, 18.0],
  [73.0, 18.1],
  [73.0, 18.2],
  [73.0, 18.4],
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** `days` from today in UTC, as the forecast range counts. */
const daysAhead = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

describe('GET /routes/:id/weather', () => {
  let ctx: TestContext;
  const weather = new FakeWeatherProvider();
  let routeId: string;

  beforeAll(async () => {
    ctx = await createTestApp({
      customize: (builder) =>
        builder.overrideProvider(WeatherProvider).useValue(weather),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    weather.reset();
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
        name: 'Amboli Ghat',
        geometry: { type: 'LineString', coordinates: LINE },
        distanceKm: 44.5,
        elevationGainM: 700,
        gpxUrl: 'https://storage.test/gpx/amboli.gpx',
      })
      .returning();
    routeId = route.id;
  });

  const forecast = (date: string, id = routeId) =>
    request(ctx.app.getHttpServer())
      .get(`/api/v1/routes/${id}/weather`)
      .query({ date });

  it("forecasts the route's start, middle and end for the day", async () => {
    weather.perPoint = [
      {
        minTempC: 21,
        maxTempC: 33,
        rainChancePercent: 10,
        rainMm: 0,
        maxWindKmh: 12,
      },
      {
        minTempC: 18,
        maxTempC: 28,
        rainChancePercent: 40,
        rainMm: 2.5,
        maxWindKmh: 20,
      },
      {
        minTempC: 22,
        maxTempC: 34,
        rainChancePercent: 5,
        rainMm: 0,
        maxWindKmh: 9,
      },
    ];
    const date = daysAhead(3);

    const response = await forecast(date);

    expect(response.status).toBe(200);
    expect(
      weatherContract.forRoute.responses[200].parse(response.body),
    ).toEqual({
      data: {
        date,
        points: [
          {
            place: 'start',
            position: [73.0, 18.0],
            forecast: {
              minTempC: 21,
              maxTempC: 33,
              rainChancePercent: 10,
              rainMm: 0,
              maxWindKmh: 12,
            },
          },
          {
            place: 'middle',
            position: [73.0, 18.2],
            forecast: {
              minTempC: 18,
              maxTempC: 28,
              rainChancePercent: 40,
              rainMm: 2.5,
              maxWindKmh: 20,
            },
          },
          {
            place: 'end',
            position: [73.0, 18.4],
            forecast: {
              minTempC: 22,
              maxTempC: 34,
              rainChancePercent: 5,
              rainMm: 0,
              maxWindKmh: 9,
            },
          },
        ],
      },
    });
    expect(weather.requests).toEqual([
      {
        points: [
          [73.0, 18.0],
          [73.0, 18.2],
          [73.0, 18.4],
        ],
        date,
      },
    ]);
  });

  it('takes the middle from halfway along the line, between its points', async () => {
    await ctx.db
      .update(routes)
      .set({
        geometry: {
          type: 'LineString',
          coordinates: [
            [73.0, 18.0],
            [73.0, 18.4],
          ],
        },
      })
      .where(eq(routes.id, routeId));

    const response = await forecast(daysAhead(1));

    const { data } = weatherContract.forRoute.responses[200].parse(
      response.body,
    );
    expect(
      data.points.map(({ place, position }) => ({ place, position })),
    ).toEqual([
      { place: 'start', position: [73.0, 18.0] },
      { place: 'middle', position: [73.0, 18.2] },
      { place: 'end', position: [73.0, 18.4] },
    ]);
  });

  it('forecasts the first and last day of the range: today and 15 days on', async () => {
    expect((await forecast(daysAhead(0))).status).toBe(200);
    expect((await forecast(daysAhead(15))).status).toBe(200);
  });

  it.each([
    ['a day past the forecast range', 16],
    ['a day already gone', -1],
  ])('rejects %s, saying which days it can forecast', async (_case, offset) => {
    const response = await forecast(daysAhead(offset));

    expect(response.status).toBe(400);
    const { error } = weatherContract.forRoute.responses[400].parse(
      response.body,
    );
    expect(error.message).toBe(
      `Forecasts cover the next 16 days only. Pick a date from ${daysAhead(0)} to ${daysAhead(15)}.`,
    );
    expect(weather.requests).toEqual([]);
  });

  it('rejects something that is not a date', async () => {
    const response = await forecast('next tuesday');

    expect(response.status).toBe(400);
    weatherContract.forRoute.responses[400].parse(response.body);
  });

  it('asks to try again when the provider fails', async () => {
    weather.fail = true;

    const response = await forecast(daysAhead(1));

    expect(response.status).toBe(502);
    const { error } = weatherContract.forRoute.responses[502].parse(
      response.body,
    );
    expect(error.message).toBe('Could not load the forecast. Try again.');
  });

  it('is not found for a deleted route', async () => {
    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, routeId));

    const response = await forecast(daysAhead(1));

    expect(response.status).toBe(404);
    weatherContract.forRoute.responses[404].parse(response.body);
    expect(weather.requests).toEqual([]);
  });
});
