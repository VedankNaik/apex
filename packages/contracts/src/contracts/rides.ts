import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  dataEnvelope,
  errorBodySchema,
  rideIdSchema,
  rideInputSchema,
  rideSchema,
  routeIdSchema,
} from '@/schemas';

const c = initContract();

/**
 * A Member's Rides. Private: every endpoint acts on the signed-in Member's own
 * ride log. Only the per-route ridden count is public, on the route itself.
 */
export const ridesContract = c.router({
  log: {
    method: 'POST',
    path: '/routes/:id/rides',
    pathParams: routeIdSchema,
    body: rideInputSchema,
    responses: {
      /**
       * Every call logs another Ride; a route can be ridden many times. A call
       * with the `id` of a Ride already logged returns that Ride instead.
       */
      201: dataEnvelope(rideSchema),
      /** `:id` is not a UUID, or the ride date is missing, malformed or in the future. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** No such route, or it was deleted. */
      404: errorBodySchema,
      /** The `id` belongs to another Ride: another Member's, or one of another route. */
      409: errorBodySchema,
    },
    summary: 'Log a Ride of a route',
  },

  list: {
    method: 'GET',
    path: '/rides',
    responses: {
      /** Rides of live routes only, newest ride date first. */
      200: dataEnvelope(z.array(rideSchema)),
      401: errorBodySchema,
    },
    summary: "The signed-in Member's ride log, newest first",
  },

  delete: {
    method: 'DELETE',
    path: '/rides/:id',
    pathParams: rideIdSchema,
    body: c.noBody(),
    responses: {
      /** Echoes the Ride id. */
      200: dataEnvelope(rideIdSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** No such Ride in the Member's log — another Member's Ride is never theirs to delete. */
      404: errorBodySchema,
    },
    summary: 'Delete a Ride from your log',
  },
});
