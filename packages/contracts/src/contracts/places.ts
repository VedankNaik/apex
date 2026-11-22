import { initContract } from '@ts-rest/core';
import { dataEnvelope, errorBodySchema, findPlaceQuerySchema, placeSchema } from '@/schemas';

const c = initContract();

export const placesContract = c.router({
  find: {
    method: 'GET',
    path: '/places',
    query: findPlaceQuerySchema,
    responses: {
      200: dataEnvelope(placeSchema),
      /** No city typed, or one too long. */
      400: errorBodySchema,
      /** No city, town or village goes by that name. */
      404: errorBodySchema,
      /** The geocoding provider failed; try again. */
      502: errorBodySchema,
    },
    summary: 'Find a city by name, for near me',
  },
});
