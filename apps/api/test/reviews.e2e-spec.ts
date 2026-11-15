import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { reviews, routes, users } from '@apex/db';
import { reviewsContract, routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('reviews', () => {
  let ctx: TestContext;
  let ownerId: string;
  let ashaId: string;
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
    ashaId = a.id;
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
  const review = (
    routeId: string,
    cookie: string,
    body: Record<string, unknown>,
  ) =>
    http()
      .put(`/api/v1/routes/${routeId}/review`)
      .set('Cookie', cookie)
      .send(body);
  const remove = (routeId: string, cookie: string) =>
    http().delete(`/api/v1/routes/${routeId}/review`).set('Cookie', cookie);
  const list = (routeId: string) =>
    http().get(`/api/v1/routes/${routeId}/reviews`);
  const listed = async (routeId: string) =>
    reviewsContract.list.responses[200].parse((await list(routeId)).body).data;
  async function rating(routeId: string) {
    const response = await http().get(`/api/v1/routes/${routeId}`);
    return routesContract.get.responses[200].parse(response.body).data.rating;
  }

  it('writes a review that anyone can then read, without signing in', async () => {
    const route = await createRoute();

    const response = await review(route.id, asha, {
      rating: 4,
      text: 'Smooth tarmac, great curves.',
    });

    expect(response.status).toBe(200);
    const { data } = reviewsContract.save.responses[200].parse(response.body);
    expect(data).toMatchObject({
      rating: 4,
      text: 'Smooth tarmac, great curves.',
      author: { id: ashaId, name: 'Asha Rao' },
    });
    expect((await list(route.id)).status).toBe(200);
    expect(await listed(route.id)).toEqual([data]);
  });

  it("never exposes the author's email", async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 5 });

    expect(JSON.stringify((await list(route.id)).body)).not.toContain(
      'a@example.com',
    );
  });

  it('allows a rating with no text, and stores blank text as none', async () => {
    const route = await createRoute();

    const response = await review(route.id, asha, { rating: 3, text: '   ' });

    expect(response.status).toBe(200);
    expect(
      reviewsContract.save.responses[200].parse(response.body).data.text,
    ).toBeNull();
  });

  it("edits the Member's own review instead of adding a second", async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 2, text: 'Patchy' });

    const response = await review(route.id, asha, {
      rating: 5,
      text: 'Resurfaced!',
    });

    expect(response.status).toBe(200);
    const reviewsOfRoute = await listed(route.id);
    expect(reviewsOfRoute).toHaveLength(1);
    expect(reviewsOfRoute[0]).toMatchObject({
      rating: 5,
      text: 'Resurfaced!',
    });
  });

  it("deletes the Member's own review, and deleting again is fine", async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 2 });
    await review(route.id, kabir, { rating: 4 });

    const response = await remove(route.id, asha);

    expect(response.status).toBe(200);
    expect(reviewsContract.delete.responses[200].parse(response.body)).toEqual({
      data: { id: route.id },
    });
    expect((await listed(route.id)).map((r) => r.author.name)).toEqual([
      'Kabir Shah',
    ]);
    expect((await remove(route.id, asha)).status).toBe(200);
  });

  it("leaves another Member's review alone when deleting", async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 2 });

    await remove(route.id, kabir);

    expect(await ctx.db.select().from(reviews)).toHaveLength(1);
  });

  it('lists reviews newest first', async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 1 });
    await review(route.id, kabir, { rating: 5 });

    expect((await listed(route.id)).map((r) => r.author.name)).toEqual([
      'Kabir Shah',
      'Asha Rao',
    ]);
  });

  it('enforces one review per Member per route in the database', async () => {
    const route = await createRoute();
    await ctx.db
      .insert(reviews)
      .values({ userId: ashaId, routeId: route.id, rating: 3 });

    await expect(
      ctx.db
        .insert(reviews)
        .values({ userId: ashaId, routeId: route.id, rating: 4 }),
    ).rejects.toThrow();
  });

  it.each([0, 6, 2.5, '4', null])(
    'rejects a rating of %j with 400',
    async (value) => {
      const route = await createRoute();

      const response = await review(route.id, asha, { rating: value });

      expect(response.status).toBe(400);
      expect(await ctx.db.select().from(reviews)).toHaveLength(0);
    },
  );

  it('rejects text over 2000 characters with 400', async () => {
    const route = await createRoute();

    const response = await review(route.id, asha, {
      rating: 4,
      text: 'a'.repeat(2001),
    });

    expect(response.status).toBe(400);
  });

  it('rejects reviewing your own route with a clear message', async () => {
    const route = await createRoute();

    const response = await review(route.id, owner, { rating: 5 });

    expect(response.status).toBe(403);
    expect(
      reviewsContract.save.responses[403].parse(response.body).error.message,
    ).toBe("You can't review your own route");
    expect(await ctx.db.select().from(reviews)).toHaveLength(0);
  });

  it('shows the average and count on the route, and none when unrated', async () => {
    const route = await createRoute();
    expect(await rating(route.id)).toEqual({ average: null, count: 0 });

    await review(route.id, asha, { rating: 5 });
    await review(route.id, kabir, { rating: 4 });
    await review(route.id, kabir, { rating: 4, text: 'edited' });

    expect(await rating(route.id)).toEqual({ average: 4.5, count: 2 });
  });

  it('shows the rating on every route in the list', async () => {
    const rated = await createRoute('Rated');
    await createRoute('Unrated');
    await review(rated.id, asha, { rating: 3 });

    const response = await http().get('/api/v1/routes');
    const byName = Object.fromEntries(
      routesContract.list.responses[200]
        .parse(response.body)
        .data.map((r) => [r.name, r.rating]),
    );

    expect(byName).toEqual({
      Rated: { average: 3, count: 1 },
      Unrated: { average: null, count: 0 },
    });
  });

  it('hides the reviews of a deleted route', async () => {
    const route = await createRoute();
    await review(route.id, asha, { rating: 4 });

    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, route.id));

    expect((await list(route.id)).status).toBe(404);
    expect((await review(route.id, kabir, { rating: 4 })).status).toBe(404);
    expect((await http().get(`/api/v1/routes/${route.id}`)).status).toBe(404);
  });

  it('returns 404 when reviewing or listing an unknown route', async () => {
    const id = '00000000-0000-4000-8000-000000000000';

    expect((await review(id, asha, { rating: 4 })).status).toBe(404);
    const response = await list(id);
    expect(response.status).toBe(404);
    expect(
      reviewsContract.list.responses[404].parse(response.body).error.code,
    ).toBe('NOT_FOUND');
  });

  it('returns 400 for an id that is not a UUID', async () => {
    expect((await list('nope')).status).toBe(400);
    expect((await review('nope', asha, { rating: 4 })).status).toBe(400);
  });

  it('rejects anonymous writes with 401 but allows anonymous reads', async () => {
    const route = await createRoute();

    expect(
      (
        await http()
          .put(`/api/v1/routes/${route.id}/review`)
          .send({ rating: 4 })
      ).status,
    ).toBe(401);
    expect(
      (await http().delete(`/api/v1/routes/${route.id}/review`)).status,
    ).toBe(401);
    expect((await list(route.id)).status).toBe(200);
  });
});
