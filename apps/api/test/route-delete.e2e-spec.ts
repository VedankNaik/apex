import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { routes, users } from '@apex/db';
import { routesContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('DELETE /routes/:id', () => {
  let ctx: TestContext;
  let ownerId: string;
  let ownerCookie: string;
  let otherCookie: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    const [owner, other] = await ctx.db
      .insert(users)
      .values([
        {
          googleId: 'google-owner',
          name: 'Asha Rao',
          email: 'asha@example.com',
        },
        {
          googleId: 'google-other',
          name: 'Kabir Shah',
          email: 'kabir@example.com',
        },
      ])
      .returning();
    ownerId = owner.id;
    ownerCookie = sessionCookie(owner.id);
    otherCookie = sessionCookie(other.id);
  });

  function sessionCookie(userId: string) {
    return `apex_session=${ctx.app.get(JwtService).sign({ sub: userId })}`;
  }

  async function createRoute(deletedAt: Date | null = null) {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: ownerId,
        name: 'Tamhini Ghat',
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

  it("soft-deletes the owner's route so it leaves the list and detail", async () => {
    const route = await createRoute();

    const response = await http()
      .delete(`/api/v1/routes/${route.id}`)
      .set('Cookie', ownerCookie);

    expect(response.status).toBe(200);
    expect(routesContract.delete.responses[200].parse(response.body)).toEqual({
      data: { id: route.id },
    });
    expect((await http().get(`/api/v1/routes/${route.id}`)).status).toBe(404);
    const list = routesContract.list.responses[200].parse(
      (await http().get('/api/v1/routes')).body,
    );
    expect(list.data).toEqual([]);
  });

  it('emits route.deleted after the soft delete', async () => {
    const route = await createRoute();
    const events: unknown[] = [];
    const emitter = ctx.app.get(EventEmitter2);
    const listener = (event: unknown) => events.push(event);
    emitter.on('route.deleted', listener);

    try {
      await http()
        .delete(`/api/v1/routes/${route.id}`)
        .set('Cookie', ownerCookie);
      expect(events).toEqual([{ routeId: route.id, contributorId: ownerId }]);
    } finally {
      emitter.off('route.deleted', listener);
    }
  });

  it("rejects deleting another contributor's route with 403", async () => {
    const route = await createRoute();

    const response = await http()
      .delete(`/api/v1/routes/${route.id}`)
      .set('Cookie', otherCookie);

    expect(response.status).toBe(403);
    expect(
      routesContract.delete.responses[403].parse(response.body).error.code,
    ).toBe('FORBIDDEN');
    expect((await http().get(`/api/v1/routes/${route.id}`)).status).toBe(200);
  });

  it('returns 404 for an unknown route', async () => {
    const response = await http()
      .delete('/api/v1/routes/00000000-0000-4000-8000-000000000000')
      .set('Cookie', ownerCookie);

    expect(response.status).toBe(404);
    expect(
      routesContract.delete.responses[404].parse(response.body).error.code,
    ).toBe('NOT_FOUND');
  });

  it('returns 404 for a route that is already deleted', async () => {
    const route = await createRoute(new Date());

    const response = await http()
      .delete(`/api/v1/routes/${route.id}`)
      .set('Cookie', ownerCookie);

    expect(response.status).toBe(404);
    expect(
      routesContract.delete.responses[404].parse(response.body).error.code,
    ).toBe('NOT_FOUND');
  });

  it('rejects an anonymous delete with 401', async () => {
    const route = await createRoute();

    const response = await http().delete(`/api/v1/routes/${route.id}`);

    expect(response.status).toBe(401);
    expect(
      routesContract.delete.responses[401].parse(response.body).error.code,
    ).toBe('UNAUTHORIZED');
  });
});
