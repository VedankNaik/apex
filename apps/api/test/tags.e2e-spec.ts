import request from 'supertest';
import { seedTagTaxonomy } from '@apex/db';
import { tagsContract } from '@apex/contracts';
import {
  createTestApp,
  resetDatabase,
  type TestContext,
} from './support/test-app';

describe('Tags', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDatabase(ctx.db);
    await seedTagTaxonomy(ctx.db);
  });

  describe('GET /tags', () => {
    it('returns the full taxonomy in the shape the contract declares', async () => {
      const response = await request(ctx.app.getHttpServer()).get(
        '/api/v1/tags',
      );

      expect(response.status).toBe(200);
      const body = tagsContract.list.responses[200].parse(response.body);
      expect(body.data.map((category) => category.name)).toEqual([
        'Road type',
        'Surface',
        'Scenery',
        'Traffic',
        'Twistiness',
        'Fuel stops',
        'Best season',
        'Difficulty',
      ]);
    });

    it('nests each value under its own category, in display order', async () => {
      const response = await request(ctx.app.getHttpServer()).get(
        '/api/v1/tags',
      );

      const { data } = tagsContract.list.responses[200].parse(response.body);
      const valuesOf = (slug: string) =>
        data
          .find((category) => category.slug === slug)
          ?.values.map((value) => value.slug);

      expect(valuesOf('road-type')).toEqual([
        'nh',
        'state-highway',
        'district-road',
        'ghat-road',
        'forest-road',
      ]);
      expect(valuesOf('difficulty')).toEqual([
        'beginner',
        'moderate',
        'challenging',
        'expert',
      ]);
      // "Moderate" exists in three categories — each must keep its own row.
      const moderateIds = data.flatMap((category) =>
        category.values
          .filter((value) => value.slug === 'moderate')
          .map((value) => value.id),
      );
      expect(new Set(moderateIds).size).toBe(3);
    });
  });
});
