import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { rideReports, routes, users } from '@apex/db';
import {
  rideReportsContract,
  ridesContract,
  routesContract,
} from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('ride reports', () => {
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
        {
          googleId: 'google-asha',
          name: 'Asha Rao',
          email: 'a@example.com',
          avatarUrl: 'https://images.test/asha.png',
        },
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
  async function loggedRide(routeId: string, cookie: string, rideDate: string) {
    const response = await http()
      .post(`/api/v1/routes/${routeId}/rides`)
      .set('Cookie', cookie)
      .send({ rideDate });
    return ridesContract.log.responses[201].parse(response.body).data;
  }
  const saveReport = (rideId: string, cookie: string, body: object) =>
    http()
      .put(`/api/v1/rides/${rideId}/report`)
      .set('Cookie', cookie)
      .send(body);
  const deleteReport = (rideId: string, cookie: string) =>
    http().delete(`/api/v1/rides/${rideId}/report`).set('Cookie', cookie);
  const listReports = (routeId: string) =>
    http().get(`/api/v1/routes/${routeId}/ride-reports`);
  const reportsOf = async (routeId: string) =>
    rideReportsContract.list.responses[200].parse(
      (await listReports(routeId)).body,
    ).data;
  async function reported(
    routeId: string,
    cookie: string,
    rideDate: string,
    text: string,
  ) {
    const ride = await loggedRide(routeId, cookie, rideDate);
    const response = await saveReport(ride.id, cookie, { text });
    expect(response.status).toBe(200);
    return ride;
  }
  async function routeDetail(routeId: string) {
    const response = await http().get(`/api/v1/routes/${routeId}`);
    return routesContract.get.responses[200].parse(response.body).data;
  }

  it('writes a Ride report on a Ride, returned on the Ride', async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');
    expect(ride.report).toBeNull();

    const response = await saveReport(ride.id, asha, {
      text: '  Landslide cleared near the second hairpin.  ',
    });

    expect(response.status).toBe(200);
    const { data } = rideReportsContract.save.responses[200].parse(
      response.body,
    );
    expect(data).toMatchObject({
      id: ride.id,
      rideDate: '2026-11-01',
      report: { text: 'Landslide cleared near the second hairpin.' },
      route: { id: route.id, latestReportDate: '2026-11-01' },
    });
  });

  it('lists the report on the route for anyone, with author name, avatar and ride date but no email', async () => {
    const route = await createRoute();
    await reported(route.id, asha, '2026-11-01', 'Fresh tarmac all the way.');

    const response = await listReports(route.id);

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain('@example.com');
    const reports = await reportsOf(route.id);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      text: 'Fresh tarmac all the way.',
      rideDate: '2026-11-01',
      author: { name: 'Asha Rao', avatarUrl: 'https://images.test/asha.png' },
    });
    expect(Object.keys(reports[0].author).sort()).toEqual([
      'avatarUrl',
      'id',
      'name',
    ]);
  });

  it('accepts 500 characters and rejects 501 with 400, storing nothing', async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');

    const tooLong = await saveReport(ride.id, asha, { text: 'a'.repeat(501) });
    expect(tooLong.status).toBe(400);
    expect(await ctx.db.select().from(rideReports)).toHaveLength(0);

    const longest = await saveReport(ride.id, asha, { text: 'a'.repeat(500) });
    expect(longest.status).toBe(200);
    expect((await reportsOf(route.id))[0].text).toHaveLength(500);
  });

  it.each([{}, { text: '' }, { text: '   ' }])(
    'rejects %j with 400',
    async (body) => {
      const route = await createRoute();
      const ride = await loggedRide(route.id, asha, '2026-11-01');

      expect((await saveReport(ride.id, asha, body)).status).toBe(400);
    },
  );

  it('edits the report, keeping one per Ride', async () => {
    const route = await createRoute();
    const ride = await reported(
      route.id,
      asha,
      '2026-11-01',
      'Road works at Mulshi.',
    );

    const response = await saveReport(ride.id, asha, {
      text: 'Road works at Mulshi, one lane open.',
    });

    expect(response.status).toBe(200);
    expect((await reportsOf(route.id)).map((r) => r.text)).toEqual([
      'Road works at Mulshi, one lane open.',
    ]);
  });

  it('returns the same report when it is sent again on a Ride logged with a client-made id', async () => {
    const route = await createRoute();
    const rideId = '6f1c2b9e-3d4a-4e5f-8a6b-7c8d9e0f1a2b';
    await http()
      .post(`/api/v1/routes/${route.id}/rides`)
      .set('Cookie', asha)
      .send({ rideDate: '2026-11-01', id: rideId });
    const body = { text: 'Landslide cleared near the second hairpin.' };

    const first = await saveReport(rideId, asha, body);
    const again = await saveReport(rideId, asha, body);

    const parse = (response: { body: unknown }) =>
      rideReportsContract.save.responses[200].parse(response.body).data.report;
    expect(again.status).toBe(200);
    expect(parse(again)).toEqual(parse(first));
    expect(await reportsOf(route.id)).toHaveLength(1);
  });

  it('keeps a newer report when an older one written offline arrives after it', async () => {
    const route = await createRoute();
    const ride = await reported(
      route.id,
      asha,
      '2026-11-01',
      'Landslide cleared, one lane open.',
    );

    const response = await saveReport(ride.id, asha, {
      text: 'Landslide at the second hairpin.',
      writtenAt: '2026-11-01T09:00:00.000Z',
    });

    expect(response.status).toBe(200);
    const { data } = rideReportsContract.save.responses[200].parse(
      response.body,
    );
    expect(data.report?.text).toBe('Landslide cleared, one lane open.');
    expect((await reportsOf(route.id)).map((r) => r.text)).toEqual([
      'Landslide cleared, one lane open.',
    ]);
  });

  it('replaces a report with one written after it, even when sent later', async () => {
    const route = await createRoute();
    const ride = await loggedRide(route.id, asha, '2026-11-01');
    await saveReport(ride.id, asha, {
      text: 'Landslide at the second hairpin.',
      writtenAt: '2026-11-01T09:00:00.000Z',
    });

    await saveReport(ride.id, asha, {
      text: 'Landslide cleared, one lane open.',
      writtenAt: '2026-11-01T18:00:00.000Z',
    });

    expect((await reportsOf(route.id)).map((r) => r.text)).toEqual([
      'Landslide cleared, one lane open.',
    ]);
  });

  it('deletes the report, keeping the Ride', async () => {
    const route = await createRoute();
    const ride = await reported(route.id, asha, '2026-11-01', 'Gravel patch.');

    const response = await deleteReport(ride.id, asha);

    expect(response.status).toBe(200);
    const { data } = rideReportsContract.delete.responses[200].parse(
      response.body,
    );
    expect(data).toMatchObject({
      id: ride.id,
      report: null,
      route: { riddenCount: 1, latestReportDate: null },
    });
    expect(await reportsOf(route.id)).toEqual([]);
    expect((await deleteReport(ride.id, asha)).status).toBe(200);
  });

  it("can't write, edit or delete the report on another Member's Ride", async () => {
    const route = await createRoute();
    const ride = await reported(route.id, asha, '2026-11-01', 'Clear road.');

    const edit = await saveReport(ride.id, kabir, { text: 'Vandalised.' });
    const remove = await deleteReport(ride.id, kabir);

    expect(edit.status).toBe(404);
    expect(
      rideReportsContract.save.responses[404].parse(edit.body).error.code,
    ).toBe('NOT_FOUND');
    expect(remove.status).toBe(404);
    expect((await reportsOf(route.id)).map((r) => r.text)).toEqual([
      'Clear road.',
    ]);
  });

  it('deletes the report with its Ride', async () => {
    const route = await createRoute();
    const ride = await reported(route.id, asha, '2026-11-01', 'Fog at dawn.');

    await http().delete(`/api/v1/rides/${ride.id}`).set('Cookie', asha);

    expect(await reportsOf(route.id)).toEqual([]);
    expect(await ctx.db.select().from(rideReports)).toHaveLength(0);
    expect((await routeDetail(route.id)).latestReportDate).toBeNull();
  });

  it("hides a deleted route's reports and stops reporting on it", async () => {
    const route = await createRoute();
    const ride = await reported(route.id, asha, '2026-11-01', 'Potholes.');

    const deleted = await http()
      .delete(`/api/v1/routes/${route.id}`)
      .set('Cookie', owner);
    expect(deleted.status).toBe(200);

    expect((await listReports(route.id)).status).toBe(404);
    expect((await saveReport(ride.id, asha, { text: 'Still' })).status).toBe(
      404,
    );
    expect((await deleteReport(ride.id, asha)).status).toBe(404);
  });

  it("lists a route's reports newest ride date first, and only that route's", async () => {
    const tamhini = await createRoute('Tamhini Ghat');
    const varandha = await createRoute('Varandha Ghat');
    await reported(tamhini.id, asha, '2026-10-20', 'October');
    await reported(tamhini.id, kabir, '2026-11-10', 'November');
    await reported(tamhini.id, asha, '2026-09-14', 'September');
    await reported(varandha.id, asha, '2026-11-15', 'Other route');
    await loggedRide(tamhini.id, kabir, '2026-11-20');

    expect(
      (await reportsOf(tamhini.id)).map((r) => [r.rideDate, r.text]),
    ).toEqual([
      ['2026-11-10', 'November'],
      ['2026-10-20', 'October'],
      ['2026-09-14', 'September'],
    ]);
  });

  it('shows the latest report date on the route list and detail', async () => {
    const reportedRoute = await createRoute('Reported');
    const quiet = await createRoute('Quiet');
    await reported(reportedRoute.id, asha, '2026-11-10', 'Newer ride');
    await reported(reportedRoute.id, kabir, '2026-10-02', 'Older ride');
    // A Ride without a report doesn't count, however recent.
    await loggedRide(quiet.id, asha, '2026-11-20');

    const response = await http().get('/api/v1/routes');
    const byName = Object.fromEntries(
      routesContract.list.responses[200]
        .parse(response.body)
        .data.map((r) => [r.name, r.latestReportDate]),
    );

    expect(byName).toEqual({ Reported: '2026-11-10', Quiet: null });
    expect((await routeDetail(reportedRoute.id)).latestReportDate).toBe(
      '2026-11-10',
    );
  });

  it('lets a contributor report on their own route', async () => {
    const route = await createRoute();

    await reported(route.id, owner, '2026-11-01', 'My usual Sunday road.');

    expect((await reportsOf(route.id)).map((r) => r.author.name)).toEqual([
      'Owner',
    ]);
  });

  it("never touches the route's rating", async () => {
    const route = await createRoute();

    await reported(route.id, asha, '2026-11-01', 'Terrible surface.');

    expect((await routeDetail(route.id)).rating).toEqual({
      average: null,
      count: 0,
    });
  });

  it("shows each Ride's report in the Member's ride log", async () => {
    const route = await createRoute();
    await reported(route.id, asha, '2026-11-01', 'Wet but fine.');
    await loggedRide(route.id, asha, '2026-10-01');

    const response = await http().get('/api/v1/rides').set('Cookie', asha);

    expect(
      ridesContract.list.responses[200]
        .parse(response.body)
        .data.map((ride) => [ride.rideDate, ride.report?.text ?? null]),
    ).toEqual([
      ['2026-11-01', 'Wet but fine.'],
      ['2026-10-01', null],
    ]);
  });

  it('returns 404 for an unknown Ride or route and 400 for an id that is not a UUID', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';

    expect((await saveReport(unknown, asha, { text: 'Hi' })).status).toBe(404);
    expect((await deleteReport(unknown, asha)).status).toBe(404);
    expect((await listReports(unknown)).status).toBe(404);
    expect((await saveReport('nope', asha, { text: 'Hi' })).status).toBe(400);
    expect((await deleteReport('nope', asha)).status).toBe(400);
    expect((await listReports('nope')).status).toBe(400);
  });

  it('rejects anonymous writes with 401', async () => {
    const route = await createRoute();
    const ride = await reported(route.id, asha, '2026-11-01', 'Clear.');

    expect(
      (
        await http()
          .put(`/api/v1/rides/${ride.id}/report`)
          .send({ text: 'Anon' })
      ).status,
    ).toBe(401);
    expect(
      (await http().delete(`/api/v1/rides/${ride.id}/report`)).status,
    ).toBe(401);
    expect((await reportsOf(route.id)).map((r) => r.text)).toEqual(['Clear.']);
  });
});
