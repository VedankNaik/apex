import { initContract } from '@ts-rest/core';
import {
  contributorIdSchema,
  contributorProfileSchema,
  dataEnvelope,
  errorBodySchema,
} from '@/schemas';

const c = initContract();

export const contributorsContract = c.router({
  get: {
    method: 'GET',
    path: '/contributors/:id',
    pathParams: contributorIdSchema,
    responses: {
      200: dataEnvelope(contributorProfileSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      404: errorBodySchema,
    },
    summary: "A contributor's public profile: name, avatar and live route count",
  },
});
