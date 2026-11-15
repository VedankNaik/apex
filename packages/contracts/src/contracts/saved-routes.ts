import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { dataEnvelope, errorBodySchema, routeIdSchema, routeSchema } from '@/schemas';

const c = initContract();

/** A Member's saved routes. Private: every endpoint acts on the signed-in Member's own list. */
export const savedRoutesContract = c.router({
  list: {
    method: 'GET',
    path: '/saved-routes',
    responses: {
      /** Live routes only, most recently saved first. */
      200: dataEnvelope(z.array(routeSchema)),
      401: errorBodySchema,
    },
    summary: "The signed-in Member's saved routes, most recently saved first",
  },

  save: {
    method: 'PUT',
    path: '/saved-routes/:id',
    pathParams: routeIdSchema,
    body: c.noBody(),
    responses: {
      /** Echoes the route id. Saving a route already saved is not an error. */
      200: dataEnvelope(routeIdSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Save a route',
  },

  unsave: {
    method: 'DELETE',
    path: '/saved-routes/:id',
    pathParams: routeIdSchema,
    body: c.noBody(),
    responses: {
      /** Echoes the route id. Un-saving a route that isn't saved is not an error. */
      200: dataEnvelope(routeIdSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
    },
    summary: 'Un-save a route',
  },
});
