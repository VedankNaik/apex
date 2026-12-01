import { JwtService } from '@nestjs/jwt';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import {
  routes,
  routeTags,
  seedTagTaxonomy,
  tagCategories,
  tagValues,
  users,
} from '@apex/db';
import { tripsContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('trips', () => {
  let ctx: TestContext;
  let ownerId: string;
  let asha: string;
  let kabir: string;
  let tamhini: string;
  let varandha: string;
  let amboli: string;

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
    tamhini = await createRoute('Tamhini Ghat', 62.4, 540);
    varandha = await createRoute('Varandha Ghat', 48.1, 820);
    amboli = await createRoute('Amboli Ghat', 35.5, 690);
  });

  function sessionCookie(userId: string) {
    return `apex_session=${ctx.app.get(JwtService).sign({ sub: userId })}`;
  }

  async function createRoute(
    name: string,
    distanceKm: number,
    elevationGainM: number,
  ) {
    const [route] = await ctx.db
      .insert(routes)
      .values({
        userId: ownerId,
        name,
        geometry: {
          type: 'LineString',
          coordinates: [
            [73.0, 18.0],
            [73.1, 18.1],
          ],
        },
        distanceKm,
        elevationGainM,
        gpxUrl: `https://storage.test/gpx/${name.toLowerCase().replace(' ', '-')}.gpx`,
      })
      .returning();
    return route.id;
  }

  async function tagRoute(routeId: string, categorySlug: string, slug: string) {
    const [value] = await ctx.db
      .select({ id: tagValues.id })
      .from(tagValues)
      .innerJoin(tagCategories, eq(tagCategories.id, tagValues.categoryId))
      .where(
        and(eq(tagCategories.slug, categorySlug), eq(tagValues.slug, slug)),
      );
    await ctx.db.insert(routeTags).values({ routeId, tagValueId: value.id });
  }

  const http = () => request(ctx.app.getHttpServer());

  async function createTrip(name = 'Konkan weekend', cookie = asha) {
    const response = await http()
      .post('/api/v1/trips')
      .set('Cookie', cookie)
      .send({ name });
    return tripsContract.create.responses[201].parse(response.body).data;
  }

  const setDays = (id: string, days: string[][], cookie = asha) =>
    http().put(`/api/v1/trips/${id}/days`).set('Cookie', cookie).send({ days });

  /** Each day's route names, `null` where a route was removed. */
  const dayNames = (trip: { days: { route: { name: string } | null }[][] }) =>
    trip.days.map((day) => day.map((entry) => entry.route?.name ?? null));

  describe('POST /trips', () => {
    it('starts a named Trip with no days', async () => {
      const response = await http()
        .post('/api/v1/trips')
        .set('Cookie', asha)
        .send({ name: '  Konkan weekend ' });

      expect(response.status).toBe(201);
      const { data } = tripsContract.create.responses[201].parse(response.body);
      expect(data).toMatchObject({ name: 'Konkan weekend', days: [] });
    });

    it('rejects a Trip with no name', async () => {
      const response = await http()
        .post('/api/v1/trips')
        .set('Cookie', asha)
        .send({ name: '  ' });

      expect(response.status).toBe(400);
      tripsContract.create.responses[400].parse(response.body);
    });

    it('needs a signed-in Member', async () => {
      const response = await http()
        .post('/api/v1/trips')
        .send({ name: 'Konkan weekend' });

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /trips/:id/days', () => {
    it("replaces the Trip's days in full, keeping each day's order", async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini], [varandha]]);

      const response = await setDays(trip.id, [[varandha, tamhini], [amboli]]);

      expect(response.status).toBe(200);
      const { data } = tripsContract.setDays.responses[200].parse(
        response.body,
      );
      expect(dayNames(data)).toEqual([
        ['Varandha Ghat', 'Tamhini Ghat'],
        ['Amboli Ghat'],
      ]);
      expect(data.days[0][0]).toEqual({
        routeId: varandha,
        route: {
          id: varandha,
          name: 'Varandha Ghat',
          distanceKm: 48.1,
          elevationGainM: 820,
          geometry: {
            type: 'LineString',
            coordinates: [
              [73.0, 18.0],
              [73.1, 18.1],
            ],
          },
          gpxUrl: 'https://storage.test/gpx/varandha-ghat.gpx',
          tags: [],
        },
      });
    });

    it("carries each route's tags in display order, so a day can warn of the monsoon", async () => {
      await seedTagTaxonomy(ctx.db);
      await tagRoute(varandha, 'best-season', 'avoid-monsoon');
      await tagRoute(varandha, 'road-type', 'ghat-road');
      const trip = await createTrip();

      const response = await setDays(trip.id, [[varandha, tamhini]]);

      const { data } = tripsContract.setDays.responses[200].parse(
        response.body,
      );
      const tags = data.days[0].map((entry) =>
        entry.route?.tags.map(({ categorySlug, slug, label }) => ({
          categorySlug,
          slug,
          label,
        })),
      );
      expect(tags).toEqual([
        [
          { categorySlug: 'road-type', slug: 'ghat-road', label: 'Ghat road' },
          {
            categorySlug: 'best-season',
            slug: 'avoid-monsoon',
            label: 'Avoid monsoon',
          },
        ],
        [],
      ]);
    });

    it('refuses a save based on an older copy of the Trip, keeping the newer days', async () => {
      const trip = await createTrip();
      const onLaptop = await setDays(trip.id, [[tamhini]]);
      const laptopCopy = tripsContract.setDays.responses[200].parse(
        onLaptop.body,
      ).data;
      await http()
        .put(`/api/v1/trips/${trip.id}/days`)
        .set('Cookie', asha)
        .send({ days: [[tamhini, varandha]], basedOn: laptopCopy.updatedAt });

      // The laptop saves again from the copy it had before the phone's change.
      const stale = await http()
        .put(`/api/v1/trips/${trip.id}/days`)
        .set('Cookie', asha)
        .send({ days: [[amboli]], basedOn: laptopCopy.updatedAt });

      expect(stale.status).toBe(409);
      const { error } = tripsContract.setDays.responses[409].parse(stale.body);
      expect(error.message).toBe(
        'This trip changed on another device. Reload it and try again.',
      );
      const after = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      expect(
        dayNames(tripsContract.get.responses[200].parse(after.body).data),
      ).toEqual([['Tamhini Ghat', 'Varandha Ghat']]);
    });

    it('takes the same route on more than one day', async () => {
      const trip = await createTrip();

      const response = await setDays(trip.id, [[tamhini], [tamhini]]);

      const { data } = tripsContract.setDays.responses[200].parse(
        response.body,
      );
      expect(dayNames(data)).toEqual([['Tamhini Ghat'], ['Tamhini Ghat']]);
    });

    it('empties the Trip when sent no days', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini]]);

      const response = await setDays(trip.id, []);

      expect(
        tripsContract.setDays.responses[200].parse(response.body).data.days,
      ).toEqual([]);
    });

    it('rejects an empty day', async () => {
      const trip = await createTrip();

      const response = await setDays(trip.id, [[tamhini], []]);

      expect(response.status).toBe(400);
      tripsContract.setDays.responses[400].parse(response.body);
    });

    it('rejects a route that does not exist, and leaves the days as they were', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini]]);

      const response = await setDays(trip.id, [[tamhini, UNKNOWN_ID]]);

      expect(response.status).toBe(422);
      tripsContract.setDays.responses[422].parse(response.body);
      const after = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      expect(
        dayNames(tripsContract.get.responses[200].parse(after.body).data),
      ).toEqual([['Tamhini Ghat']]);
    });

    it('rejects adding a route its contributor deleted', async () => {
      const trip = await createTrip();
      await ctx.db
        .update(routes)
        .set({ deletedAt: new Date() })
        .where(eq(routes.id, amboli));

      const response = await setDays(trip.id, [[amboli]]);

      expect(response.status).toBe(422);
      tripsContract.setDays.responses[422].parse(response.body);
    });
  });

  describe('a route deleted by its contributor', () => {
    it('stays in its day as removed, and can be saved back or taken out', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini, varandha], [amboli]]);
      const deleted = await http()
        .delete(`/api/v1/routes/${varandha}`)
        .set('Cookie', sessionCookie(ownerId));
      expect(deleted.status).toBe(200);

      const fetched = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      const { data } = tripsContract.get.responses[200].parse(fetched.body);
      expect(dayNames(data)).toEqual([['Tamhini Ghat', null], ['Amboli Ghat']]);
      expect(data.days[0][1]).toEqual({ routeId: varandha, route: null });

      // Saving the days as they are keeps the gap; leaving it out removes it.
      const kept = await setDays(trip.id, [[tamhini, varandha], [amboli]]);
      expect(
        dayNames(tripsContract.setDays.responses[200].parse(kept.body).data),
      ).toEqual([['Tamhini Ghat', null], ['Amboli Ghat']]);
      const removed = await setDays(trip.id, [[tamhini], [amboli]]);
      expect(
        dayNames(tripsContract.setDays.responses[200].parse(removed.body).data),
      ).toEqual([['Tamhini Ghat'], ['Amboli Ghat']]);
    });
  });

  describe('GET /trips', () => {
    it("lists the Member's own Trips, most recently changed first, with their size", async () => {
      const konkan = await createTrip('Konkan weekend');
      await createTrip('Goa run');
      await createTrip("Kabir's trip", kabir);
      await setDays(konkan.id, [[tamhini, varandha], [amboli]]);

      const response = await http().get('/api/v1/trips').set('Cookie', asha);

      expect(response.status).toBe(200);
      const { data } = tripsContract.list.responses[200].parse(response.body);
      expect(
        data.map(({ name, dayCount, routeCount }) => ({
          name,
          dayCount,
          routeCount,
        })),
      ).toEqual([
        { name: 'Konkan weekend', dayCount: 2, routeCount: 3 },
        { name: 'Goa run', dayCount: 0, routeCount: 0 },
      ]);
    });
  });

  describe('PATCH /trips/:id', () => {
    it('renames the Trip and keeps its days', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini]]);

      const response = await http()
        .patch(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha)
        .send({ name: 'Konkan long weekend' });

      expect(response.status).toBe(200);
      const { data } = tripsContract.rename.responses[200].parse(response.body);
      expect(data.name).toBe('Konkan long weekend');
      expect(dayNames(data)).toEqual([['Tamhini Ghat']]);
    });
  });

  describe('PUT /trips/:id/start-date', () => {
    const setStartDate = (id: string, startDate: unknown, cookie = asha) =>
      http()
        .put(`/api/v1/trips/${id}/start-date`)
        .set('Cookie', cookie)
        .send({ startDate });

    it('starts a new Trip with no start date', async () => {
      const trip = await createTrip();

      expect(trip.startDate).toBeNull();
    });

    it('sets the start date and keeps the days', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini], [varandha]]);

      const response = await setStartDate(trip.id, '2026-12-05');

      expect(response.status).toBe(200);
      const { data } = tripsContract.setStartDate.responses[200].parse(
        response.body,
      );
      expect(data.startDate).toBe('2026-12-05');
      expect(dayNames(data)).toEqual([['Tamhini Ghat'], ['Varandha Ghat']]);
      const after = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      expect(
        tripsContract.get.responses[200].parse(after.body).data.startDate,
      ).toBe('2026-12-05');
    });

    it('counts as a change, so the Trip moves to the top of the list', async () => {
      const konkan = await createTrip('Konkan weekend');
      await createTrip('Goa run');

      const response = await setStartDate(konkan.id, '2026-12-05');

      const { data } = tripsContract.setStartDate.responses[200].parse(
        response.body,
      );
      expect(data.updatedAt > konkan.updatedAt).toBe(true);
      const list = await http().get('/api/v1/trips').set('Cookie', asha);
      expect(
        tripsContract.list.responses[200]
          .parse(list.body)
          .data.map(({ name }) => name),
      ).toEqual(['Konkan weekend', 'Goa run']);
    });

    it('refuses a date based on an older copy of the Trip, keeping the newer one', async () => {
      const trip = await createTrip();
      const onLaptop = await setStartDate(trip.id, '2026-12-05');
      const laptopCopy = tripsContract.setStartDate.responses[200].parse(
        onLaptop.body,
      ).data;
      await http()
        .put(`/api/v1/trips/${trip.id}/start-date`)
        .set('Cookie', asha)
        .send({ startDate: '2026-12-12', basedOn: laptopCopy.updatedAt });

      // The laptop saves again from the copy it had before the phone's change.
      const stale = await http()
        .put(`/api/v1/trips/${trip.id}/start-date`)
        .set('Cookie', asha)
        .send({ startDate: '2026-12-19', basedOn: laptopCopy.updatedAt });

      expect(stale.status).toBe(409);
      const { error } = tripsContract.setStartDate.responses[409].parse(
        stale.body,
      );
      expect(error.message).toBe(
        'This trip changed on another device. Reload it and try again.',
      );
      const after = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      expect(
        tripsContract.get.responses[200].parse(after.body).data.startDate,
      ).toBe('2026-12-12');
    });

    it('clears the start date when sent null', async () => {
      const trip = await createTrip();
      await setStartDate(trip.id, '2026-12-05');

      const response = await setStartDate(trip.id, null);

      expect(response.status).toBe(200);
      expect(
        tripsContract.setStartDate.responses[200].parse(response.body).data
          .startDate,
      ).toBeNull();
    });

    it.each(['2026-11-31', '05-12-2026', '2026-12-05T00:00:00Z', undefined])(
      'rejects %s, which is not a day',
      async (startDate) => {
        const trip = await createTrip();

        const response = await setStartDate(trip.id, startDate);

        expect(response.status).toBe(400);
        tripsContract.setStartDate.responses[400].parse(response.body);
      },
    );
  });

  describe('DELETE /trips/:id', () => {
    it('deletes the Trip', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini]]);

      const response = await http()
        .delete(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);

      expect(response.status).toBe(200);
      expect(
        tripsContract.delete.responses[200].parse(response.body).data,
      ).toEqual({ id: trip.id });
      const after = await http()
        .get(`/api/v1/trips/${trip.id}`)
        .set('Cookie', asha);
      expect(after.status).toBe(404);
    });
  });

  describe("another Member's Trip", () => {
    it('cannot be read, renamed, replanned or deleted, as if it did not exist', async () => {
      const trip = await createTrip();
      await setDays(trip.id, [[tamhini]]);
      const path = `/api/v1/trips/${trip.id}`;

      const attempts = await Promise.all([
        http().get(path).set('Cookie', kabir),
        http().patch(path).set('Cookie', kabir).send({ name: 'Mine now' }),
        setDays(trip.id, [[varandha]], kabir),
        http()
          .put(`${path}/start-date`)
          .set('Cookie', kabir)
          .send({ startDate: '2026-12-05' }),
        http().delete(path).set('Cookie', kabir),
      ]);

      expect(attempts.map((response) => response.status)).toEqual([
        404, 404, 404, 404, 404,
      ]);
      const own = await http().get(path).set('Cookie', asha);
      const { data } = tripsContract.get.responses[200].parse(own.body);
      expect(data.name).toBe('Konkan weekend');
      expect(data.startDate).toBeNull();
      expect(dayNames(data)).toEqual([['Tamhini Ghat']]);
    });

    it('needs a signed-in Member to read any Trip', async () => {
      const trip = await createTrip();

      const response = await http().get(`/api/v1/trips/${trip.id}`);

      expect(response.status).toBe(401);
    });
  });
});
