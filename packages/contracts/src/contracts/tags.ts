import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { dataEnvelope, tagCategorySchema } from '@/schemas';

const c = initContract();

export const tagsContract = c.router({
  list: {
    method: 'GET',
    path: '/tags',
    responses: {
      200: dataEnvelope(z.array(tagCategorySchema)),
    },
    // The taxonomy is seeded and read-only in v1 — no create/update/delete.
    summary: 'The full tag taxonomy, grouped by category',
  },
});
