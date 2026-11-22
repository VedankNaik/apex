import { initContract } from '@ts-rest/core';
import { dataEnvelope, errorBodySchema, pointOfInterestSchema, routeIdSchema } from '@/schemas';
import { z } from 'zod';

const c = initContract();

export const pointsOfInterestContract = c.router({
  list: {
    method: 'GET',
    path: '/routes/:id/points-of-interest',
    pathParams: routeIdSchema,
    responses: {
      200: dataEnvelope(z.array(pointOfInterestSchema)),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      404: errorBodySchema,
      /** The Points of interest provider failed; try again. */
      502: errorBodySchema,
    },
    summary: 'Points of interest within POINT_OF_INTEREST_CORRIDOR_M of a route',
  },
});
