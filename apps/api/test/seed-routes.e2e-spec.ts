import { eq } from 'drizzle-orm';
import request from 'supertest';
import { routes } from '@apex/db';
import { routesContract } from '@apex/contracts';
import { RouteSeeder } from '@api/seed/route-seeder';
import { SeedModule } from '@api/seed/seed.module';
import { GpxStorage } from '@api/storage/gpx-storage';
import { FakeGpxStorage } from './support/fake-gpx-storage';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

/** The eight categories of GLOSSARY.md → Tag Taxonomy. */
const TAG_CATEGORIES = [
  'road-type',
  'surface',
  'scenery',
  'traffic',
  'twistiness',
  'fuel-stops',
  'best-season',
  'difficulty',
];

describe('route seed', () => {
  let ctx: TestContext;
  const storage = new FakeGpxStorage();

  beforeAll(async () => {
    ctx = await createTestApp({
      imports: [SeedModule],
      customize: (builder) =>
        builder.overrideProvider(GpxStorage).useValue(storage),
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  // A migrated database and nothing else — the seed brings its own taxonomy.
  beforeEach(async () => {
    storage.objects.clear();
    await resetDatabase(ctx.db);
  });

  const seed = () => ctx.app.get(RouteSeeder).seed();

  async function listRoutes() {
    const response = await request(ctx.app.getHttpServer()).get(
      '/api/v1/routes?limit=100',
    );
    expect(response.status).toBe(200);
    return routesContract.list.responses[200].parse(response.body);
  }

  it('puts at least 10 complete routes on the map', async () => {
    await seed();

    const { data, meta } = await listRoutes();
    expect(meta.total).toBeGreaterThanOrEqual(10);
    for (const route of data) {
      expect(route.name).not.toBe('');
      expect(route.description).toEqual(expect.any(String));
      expect(route.geometry.coordinates.length).toBeGreaterThan(1);
      expect(route.distanceKm).toBeGreaterThan(0);
      expect(route.elevationGainM).toBeGreaterThan(0);
      expect(route.elevationsM).toHaveLength(route.geometry.coordinates.length);
      expect(new Set(route.tags.map((tag) => tag.categorySlug))).toEqual(
        new Set(TAG_CATEGORIES),
      );
    }
  });

  it('spreads routes across ghats, coast and plains', async () => {
    await seed();

    const { data } = await listRoutes();
    const scenery = new Set(
      data.flatMap((route) =>
        route.tags
          .filter((tag) => tag.categorySlug === 'scenery')
          .map((tag) => tag.slug),
      ),
    );
    expect([...scenery]).toEqual(
      expect.arrayContaining(['ghats-hills', 'coastal', 'plains']),
    );
  });

  it('is safe to run twice — same routes, same ids, no duplicates', async () => {
    await seed();
    const first = await listRoutes();

    await seed();
    const second = await listRoutes();

    expect(second.meta.total).toBe(first.meta.total);
    expect(second.data).toEqual(first.data);
  });

  it('leaves a seed route its contributor deleted deleted', async () => {
    await seed();
    const { data } = await listRoutes();
    const [deleted] = data;
    await ctx.db
      .update(routes)
      .set({ deletedAt: new Date() })
      .where(eq(routes.id, deleted.id));

    await seed();

    const after = await listRoutes();
    expect(after.meta.total).toBe(data.length - 1);
    expect(after.data.map((route) => route.id)).not.toContain(deleted.id);
  });
});
