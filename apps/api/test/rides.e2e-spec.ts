import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { rides, routes, users } from '@apex/db';
import { ridesContract, routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('rides', () => {
  let ctx: TestContext;
  let ownerId: string;
  let owner: string;
  let asha: string;
  let kabir: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    const [o, a, k] = await ctx.db
      .insert(users)
      .values([
        { googleId: 'google-owner', name: 'Owner', email: 'o@example.com' },
        { googleId: 'google-asha', name: 'Asha Rao', email: 'a@example.com' },
        {
          googleId: 'google-kabir',
          name: 'Kabir Shah',
          email: 'k@example.com',
        },
      ])
      .returning();
    ownerId = o.id;
    owner = sessionCookie(o.id);
    asha = sessionCookie(a.id);
    kabir = sessionCookie(k.id);
  });

  function sessionCookie(userId: string) {
    return `apex_session=${ctx.app.get(JwtService).sign({ sub: userId })}`;
  }

  async function createRoute(name = 'Tamhini Ghat') {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: ownerId,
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
      })
      .returning();
    return route;
  }

  const http = () => request(ctx.app.getHttpServer());
  const logRide = (routeId: string, cookie: string, body: object) =>
    http()
      .post(`/api/v1/routes/${routeId}/rides`)
      .set('Cookie', cookie)
      .send(body);
  const deleteRide = (rideId: string, cookie: string) =>
    http().delete(`/api/v1/rides/${rideId}`).set('Cookie', cookie);
  const listRides = (cookie: string) =>
    http().get('/api/v1/rides').set('Cookie', cookie);
  const rideLog = async (cookie: string) =>
    ridesContract.list.responses[200].parse((await listRides(cookie)).body)
      .data;
  async function loggedRide(routeId: string, cookie: string, rideDate: string) {
    const response = await logRide(routeId, cookie, { rideDate });
    return ridesContract.log.responses[201].parse(response.body).data;
  }
  async function riddenCount(routeId: string) {
    const response = await http().get(`/api/v1/routes/${routeId}`);
    return routesContract.get.responses[200].parse(response.body).data
      .riddenCount;
  }

  it('logs a Ride of a route on a date, returned with the route', async () => {
    const route = await createRoute();

    const response = await logRide(route.id, asha, { rideDate: '2026-11-01' });

    expect(response.status).toBe(201);
    const { data } = ridesContract.log.responses[201].parse(response.body);
    expect(data).toMatchObject({
      rideDate: '2026-11-01',
      route: { id: route.id, name: 'Tamhini Ghat', riddenCount: 1 },
    });
  });

  it('logs a Ride once when it is sent again with the same client-made id', async () => {
    const route = await createRoute();
    const id = '6f1c2b9e-3d4a-4e5f-8a6b-7c8d9e0f1a2b';

    const first = await logRide(route.id, asha, { rideDate: '2026-11-01', id });
    const again = await logRide(route.id, asha, { rideDate: '2026-11-01', id });

    expect(first.status).toBe(201);
    expect(again.status).toBe(201);
    const { data } = ridesContract.log.responses[201].parse(again.body);
    expect(data).toMatchObject({
      id,
      rideDate: '2026-11-01',
      route: { id: route.id, riddenCount: 1 },
    });
    expect(await rideLog(asha)).toHaveLength(1);
  });

  it("refuses with 409 a client-made id already taken by another Member's Ride", async () => {
    const route = await createRoute();
    const id = '6f1c2b9e-3d4a-4e5f-8a6b-7c8d9e0f1a2b';
    await logRide(route.id, kabir, { rideDate: '2026-11-01', id });

    const response = await logRide(route.id, asha, {
      rideDate: '2026-11-01',
      id,
    });

    expect(response.status).toBe(409);
    expect(await rideLog(asha)).toHaveLength(0);
    expect(await riddenCount(route.id)).toBe(1);
  });

  it('rejects a future ride date with 400 and logs nothing', async () => {
    const route = await createRoute();

    const response = await logRide(route.id, asha, { rideDate: '2999-01-01' });

    expect(response.status).toBe(400);
    expect(await ctx.db.select().from(rides)).toHaveLength(0);
  });

  it.each([{}, { rideDate: '01/11/2026' }, { rideDate: '2026-02-30' }])(
    'rejects %j with 400',
    async (body) => {
      const route = await createRoute();

      expect((await logRide(route.id, asha, body)).status).toBe(400);
    },
  );

  it('logs the same route many times, each counted', async () => {
    const route = await createRoute();

    await loggedRide(route.id, asha, '2026-10-01');
    await loggedRide(route.id, asha, '2026-10-01');
    await loggedRide(route.id, kabir, '2026-10-05');

    expect(await riddenCount(route.id)).toBe(3);
    expect(await rideLog(asha)).toHaveLength(2);
  });

  it('lets a contributor log Rides on their own route', async () => {
    const route = await createRoute();

    const response = await logRide(route.id, owner, { rideDate: '2026-11-01' });

    expect(response.status).toBe(201);
    expect(await riddenCount(route.id)).toBe(1);
  });

  it("lists only the Member's own Rides, newest ride date first, with their routes", async () => {
    const tamhini = await createRoute('Tamhini Ghat');
    const varandha = await createRoute('Varandha Ghat');
    await loggedRide(tamhini.id, asha, '2026-09-14');
    await loggedRide(varandha.id, asha, '2026-11-02');
    await loggedRide(tamhini.id, asha, '2026-10-20');
    await loggedRide(tamhini.id, kabir, '2026-11-10');

    const response = await listRides(asha);

    expect(response.status).toBe(200);
    expect(
      (await rideLog(asha)).map((ride) => [ride.route.name, ride.rideDate]),
    ).toEqual([
      ['Varandha Ghat', '2026-11-02'],
      ['Tamhini Ghat', '2026-10-20'],
      ['Tamhini Ghat', '2026-09-14'],
    ]);
    expect((await rideLog(kabir)).map((ride) => ride.rideDate)).toEqual([
      '2026-11-10',
    ]);
  });

  it('deletes a Ride from the log and the count', async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');
    await loggedRide(route.id, asha, '2026-11-02');

    const response = await deleteRide(ride.id, asha);

    expect(response.status).toBe(200);
    expect(ridesContract.delete.responses[200].parse(response.body)).toEqual({
      data: { id: ride.id },
    });
    expect((await rideLog(asha)).map((r) => r.rideDate)).toEqual([
      '2026-11-02',
    ]);
    expect(await riddenCount(route.id)).toBe(1);
  });

  it("can't delete another Member's Ride", async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');

    const response = await deleteRide(ride.id, kabir);

    expect(response.status).toBe(404);
    expect(
      ridesContract.delete.responses[404].parse(response.body).error.code,
    ).toBe('NOT_FOUND');
    expect(await rideLog(asha)).toHaveLength(1);
  });

  it('shows the ridden count on the route detail and every route in the list', async () => {
    const ridden = await createRoute('Ridden');
    await createRoute('Unridden');
    expect(await riddenCount(ridden.id)).toBe(0);
    await loggedRide(ridden.id, asha, '2026-11-01');
    await loggedRide(ridden.id, kabir, '2026-11-01');

    const response = await http().get('/api/v1/routes');
    const byName = Object.fromEntries(
      routesContract.list.responses[200]
        .parse(response.body)
        .data.map((r) => [r.name, r.riddenCount]),
    );

    expect(byName).toEqual({ Ridden: 2, Unridden: 0 });
    expect(await riddenCount(ridden.id)).toBe(2);
  });

  it('hides the Rides of a deleted route and stops logging on it', async () => {
    const route = await createRoute('Deleted');
    const kept = await createRoute('Kept');
    await loggedRide(route.id, asha, '2026-11-01');
    await loggedRide(kept.id, asha, '2026-10-01');

    const deleted = await http()
      .delete(`/api/v1/routes/${route.id}`)
      .set('Cookie', owner);
    expect(deleted.status).toBe(200);

    expect((await rideLog(asha)).map((ride) => ride.route.name)).toEqual([
      'Kept',
    ]);
    expect(
      (await logRide(route.id, asha, { rideDate: '2026-11-02' })).status,
    ).toBe(404);
    expect((await http().get(`/api/v1/routes/${route.id}`)).status).toBe(404);
  });

  it('returns 404 for an unknown route and 400 for an id that is not a UUID', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';

    expect(
      (await logRide(unknown, asha, { rideDate: '2026-11-01' })).status,
    ).toBe(404);
    expect(
      (await logRide('nope', asha, { rideDate: '2026-11-01' })).status,
    ).toBe(400);
    expect((await deleteRide('nope', asha)).status).toBe(400);
    expect((await deleteRide(unknown, asha)).status).toBe(404);
  });

  it('rejects every anonymous request with 401', async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');

    expect(
      (
        await http()
          .post(`/api/v1/routes/${route.id}/rides`)
          .send({ rideDate: '2026-11-01' })
      ).status,
    ).toBe(401);
    expect((await http().get('/api/v1/rides')).status).toBe(401);
    expect((await http().delete(`/api/v1/rides/${ride.id}`)).status).toBe(401);
    expect(await ctx.db.select().from(rides)).toHaveLength(1);
  });

  it("removes a Member's Rides when their account is deleted", async () => {
    const route = await createRoute();
    await loggedRide(route.id, asha, '2026-11-01');

    await ctx.db.delete(users).where(eq(users.name, 'Asha Rao'));

    expect(await riddenCount(route.id)).toBe(0);
  });
});
