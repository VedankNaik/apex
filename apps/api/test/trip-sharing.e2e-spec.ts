import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { routes, users } from '@apex/db';
import { tripsContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** A well-formed token no Trip has. */
const UNUSED_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

describe('trip sharing', () => {
  let ctx: TestContext;
  let ashaId: string;
  let asha: string;
  let kabir: string;
  let tamhini: string;
  let varandha: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    const [a, k] = await ctx.db
      .insert(users)
      .values([
        {
          googleId: 'google-asha',
          name: 'Asha Rao',
          email: 'asha@example.com',
          avatarUrl: 'https://avatars.test/asha.png',
        },
        {
          googleId: 'google-kabir',
          name: 'Kabir Shah',
          email: 'kabir@example.com',
        },
      ])
      .returning();
    ashaId = a.id;
    asha = sessionCookie(a.id);
    kabir = sessionCookie(k.id);
    tamhini = await createRoute('Tamhini Ghat');
    varandha = await createRoute('Varandha Ghat');
  });

  function sessionCookie(userId: string) {
    return `apex_session=${ctx.app.get(JwtService).sign({ sub: userId })}`;
  }

  async function createRoute(name: string) {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: ashaId,
        name,
        geometry: {
          type: 'LineString',
          coordinates: [
            [73.0, 18.0],
            [73.1, 18.1],
          ],
        },
        distanceKm: 40,
        elevationGainM: 500,
        gpxUrl: `https://storage.test/gpx/${name}.gpx`,
      })
      .returning();
    return route.id;
  }

  const http = () => request(ctx.app.getHttpServer());

  /** Asha's Trip from 5 December, Tamhini on day 1 and Varandha on day 2. */
  async function createPlannedTrip() {
    const created = await http()
      .post('/api/v1/trips')
      .set('Cookie', asha)
      .send({ name: 'Konkan weekend' });
    const { id } = tripsContract.create.responses[201].parse(created.body).data;
    await http()
      .put(`/api/v1/trips/${id}/days`)
      .set('Cookie', asha)
      .send({ days: [[tamhini], [varandha]] });
    await http()
      .put(`/api/v1/trips/${id}/start-date`)
      .set('Cookie', asha)
      .send({ startDate: '2026-12-05' });
    return id;
  }

  async function share(tripId: string, cookie = asha) {
    return http().post(`/api/v1/trips/${tripId}/share`).set('Cookie', cookie);
  }

  async function shareToken(tripId: string) {
    const response = await share(tripId);
    return tripsContract.share.responses[200].parse(response.body).data
      .shareToken!;
  }

  const openShared = (token: string) =>
    http().get(`/api/v1/shared-trips/${token}`);

  const dayNames = (trip: { days: { route: { name: string } | null }[][] }) =>
    trip.days.map((day) => day.map((entry) => entry.route?.name ?? null));

  it('makes a share link that anyone can open, signed out, without the owner’s email', async () => {
    const tripId = await createPlannedTrip();

    const shared = await share(tripId);
    expect(shared.status).toBe(200);
    const token = tripsContract.share.responses[200].parse(shared.body).data
      .shareToken;
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);

    const opened = await openShared(token!);

    expect(opened.status).toBe(200);
    const { data } = tripsContract.getShared.responses[200].parse(opened.body);
    expect(data.name).toBe('Konkan weekend');
    expect(data.startDate).toBe('2026-12-05');
    expect(data.owner).toEqual({
      id: ashaId,
      name: 'Asha Rao',
      avatarUrl: 'https://avatars.test/asha.png',
    });
    expect(dayNames(data)).toEqual([['Tamhini Ghat'], ['Varandha Ghat']]);
    expect(JSON.stringify(opened.body)).not.toContain('asha@example.com');
  });

  it('keeps the same link when asked to share again', async () => {
    const tripId = await createPlannedTrip();

    const first = await shareToken(tripId);
    const second = await shareToken(tripId);

    expect(second).toBe(first);
  });

  it('turns the link off, so the old one fails, and a new one works', async () => {
    const tripId = await createPlannedTrip();
    const oldToken = await shareToken(tripId);

    const revoked = await http()
      .delete(`/api/v1/trips/${tripId}/share`)
      .set('Cookie', asha);

    expect(revoked.status).toBe(200);
    expect(
      tripsContract.unshare.responses[200].parse(revoked.body).data.shareToken,
    ).toBeNull();
    const old = await openShared(oldToken);
    expect(old.status).toBe(404);
    const { error } = tripsContract.getShared.responses[404].parse(old.body);
    expect(error.message).toBe(
      'This share link no longer works. Ask whoever shared it for a new one.',
    );

    const newToken = await shareToken(tripId);
    expect(newToken).not.toBe(oldToken);
    expect((await openShared(newToken)).status).toBe(200);
  });

  it('copies a shared Trip into a new Trip of the Member’s own, with the same days and start date', async () => {
    const tripId = await createPlannedTrip();
    const token = await shareToken(tripId);

    const copied = await http()
      .post(`/api/v1/shared-trips/${token}/copy`)
      .set('Cookie', kabir);

    expect(copied.status).toBe(201);
    const { data: copy } = tripsContract.copyShared.responses[201].parse(
      copied.body,
    );
    expect(copy.id).not.toBe(tripId);
    expect(copy.name).toBe('Konkan weekend');
    expect(copy.startDate).toBe('2026-12-05');
    expect(dayNames(copy)).toEqual([['Tamhini Ghat'], ['Varandha Ghat']]);
    expect(copy.shareToken).toBeNull();

    const kabirsTrips = await http().get('/api/v1/trips').set('Cookie', kabir);
    expect(
      tripsContract.list.responses[200]
        .parse(kabirsTrips.body)
        .data.map((trip) => trip.id),
    ).toEqual([copy.id]);
    // The copy is Kabir's to change; Asha's Trip stays as it was.
    await http()
      .put(`/api/v1/trips/${copy.id}/days`)
      .set('Cookie', kabir)
      .send({ days: [[varandha]] });
    const original = await openShared(token);
    expect(
      dayNames(
        tripsContract.getShared.responses[200].parse(original.body).data,
      ),
    ).toEqual([['Tamhini Ghat'], ['Varandha Ghat']]);
  });

  it('leaves routes deleted since out of a copy, and any day they leave empty', async () => {
    const tripId = await createPlannedTrip();
    const token = await shareToken(tripId);
    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, varandha));

    const copied = await http()
      .post(`/api/v1/shared-trips/${token}/copy`)
      .set('Cookie', kabir);

    expect(
      dayNames(tripsContract.copyShared.responses[201].parse(copied.body).data),
    ).toEqual([['Tamhini Ghat']]);
  });

  it('needs a signed-in Member to copy', async () => {
    const token = await shareToken(await createPlannedTrip());

    const response = await http().post(`/api/v1/shared-trips/${token}/copy`);

    expect(response.status).toBe(401);
  });

  it('cannot copy a link that was turned off', async () => {
    const tripId = await createPlannedTrip();
    const token = await shareToken(tripId);
    await http().delete(`/api/v1/trips/${tripId}/share`).set('Cookie', asha);

    const response = await http()
      .post(`/api/v1/shared-trips/${token}/copy`)
      .set('Cookie', kabir);

    expect(response.status).toBe(404);
    tripsContract.copyShared.responses[404].parse(response.body);
  });

  it('cannot copy a link that never existed', async () => {
    const response = await http()
      .post(`/api/v1/shared-trips/${UNUSED_TOKEN}/copy`)
      .set('Cookie', kabir);

    expect(response.status).toBe(404);
    tripsContract.copyShared.responses[404].parse(response.body);
  });

  it('lets only the owner make or turn off the link', async () => {
    const tripId = await createPlannedTrip();
    const token = await shareToken(tripId);

    const attempts = await Promise.all([
      share(tripId, kabir),
      http().delete(`/api/v1/trips/${tripId}/share`).set('Cookie', kabir),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([404, 404]);
    expect((await openShared(token)).status).toBe(200);
  });

  it('rejects something that is not a share token', async () => {
    const response = await openShared('not-a-token');

    expect(response.status).toBe(400);
    tripsContract.getShared.responses[400].parse(response.body);
  });
});
