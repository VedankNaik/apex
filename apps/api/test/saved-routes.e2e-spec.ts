import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { routes, users } from '@apex/db';
import { savedRoutesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('saved routes', () => {
  let ctx: TestContext;
  let ownerId: string;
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
    const [owner, a, k] = await ctx.db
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
    ownerId = owner.id;
    asha = sessionCookie(a.id);
    kabir = sessionCookie(k.id);
  });

  function sessionCookie(userId: string) {
    return `apex_session=${ctx.app.get(JwtService).sign({ sub: userId })}`;
  }

  async function createRoute(
    name = 'Tamhini Ghat',
    deletedAt: Date | null = null,
  ) {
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
        deletedAt,
      })
      .returning();
    return route;
  }

  const http = () => request(ctx.app.getHttpServer());
  const save = (id: string, cookie: string) =>
    http().put(`/api/v1/saved-routes/${id}`).set('Cookie', cookie);
  const unsave = (id: string, cookie: string) =>
    http().delete(`/api/v1/saved-routes/${id}`).set('Cookie', cookie);
  async function savedNames(cookie: string) {
    const response = await http()
      .get('/api/v1/saved-routes')
      .set('Cookie', cookie);
    expect(response.status).toBe(200);
    return savedRoutesContract.list.responses[200]
      .parse(response.body)
      .data.map((route) => route.name);
  }

  it('saves a route and lists it with its detail', async () => {
    const route = await createRoute();

    const response = await save(route.id, asha);

    expect(response.status).toBe(200);
    expect(
      savedRoutesContract.save.responses[200].parse(response.body),
    ).toEqual({
      data: { id: route.id },
    });
    const list = await http().get('/api/v1/saved-routes').set('Cookie', asha);
    const { data } = savedRoutesContract.list.responses[200].parse(list.body);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ id: route.id, name: 'Tamhini Ghat' });
  });

  it('lists the most recently saved route first', async () => {
    const first = await createRoute('First');
    const second = await createRoute('Second');
    await save(first.id, asha);
    await save(second.id, asha);

    expect(await savedNames(asha)).toEqual(['Second', 'First']);
  });

  it('saving twice keeps one save', async () => {
    const route = await createRoute();
    await save(route.id, asha);

    expect((await save(route.id, asha)).status).toBe(200);
    expect(await savedNames(asha)).toEqual(['Tamhini Ghat']);
  });

  it('un-saves a route, and un-saving again is fine', async () => {
    const route = await createRoute();
    await save(route.id, asha);

    const response = await unsave(route.id, asha);

    expect(response.status).toBe(200);
    expect(
      savedRoutesContract.unsave.responses[200].parse(response.body),
    ).toEqual({
      data: { id: route.id },
    });
    expect(await savedNames(asha)).toEqual([]);
    expect((await unsave(route.id, asha)).status).toBe(200);
  });

  it("keeps one Member's saves private from another", async () => {
    const route = await createRoute();
    await save(route.id, asha);

    expect(await savedNames(kabir)).toEqual([]);
    await unsave(route.id, kabir);
    expect(await savedNames(asha)).toEqual(['Tamhini Ghat']);
  });

  it('drops a route its contributor later deletes from the list', async () => {
    const route = await createRoute();
    await createRoute('Kept').then((kept) => save(kept.id, asha));
    await save(route.id, asha);

    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, route.id));

    expect(await savedNames(asha)).toEqual(['Kept']);
  });

  it('returns 404 when saving an unknown or deleted route', async () => {
    const deleted = await createRoute('Gone', new Date());

    for (const id of ['00000000-0000-4000-8000-000000000000', deleted.id]) {
      const response = await save(id, asha);
      expect(response.status).toBe(404);
      expect(
        savedRoutesContract.save.responses[404].parse(response.body).error.code,
      ).toBe('NOT_FOUND');
    }
  });

  it('returns 400 for an id that is not a UUID', async () => {
    expect((await save('nope', asha)).status).toBe(400);
  });

  it('rejects anonymous requests with 401', async () => {
    const route = await createRoute();

    expect((await http().get('/api/v1/saved-routes')).status).toBe(401);
    expect((await http().put(`/api/v1/saved-routes/${route.id}`)).status).toBe(
      401,
    );
    expect(
      (await http().delete(`/api/v1/saved-routes/${route.id}`)).status,
    ).toBe(401);
  });
});
