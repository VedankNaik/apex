import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  dataEnvelope,
  errorBodySchema,
  rideIdSchema,
  rideReportInputSchema,
  rideReportSchema,
  rideSchema,
  routeIdSchema,
} from '@/schemas';

const c = initContract();

/**
 * Ride reports. Reading a route's reports is public; writing acts on the
 * report of one of the signed-in Member's own Rides.
 */
export const rideReportsContract = c.router({
  list: {
    method: 'GET',
    path: '/routes/:id/ride-reports',
    pathParams: routeIdSchema,
    responses: {
      /** Newest ride date first. */
      200: dataEnvelope(z.array(rideReportSchema)),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      /** No such route, or it was deleted. */
      404: errorBodySchema,
    },
    summary: "A route's Ride reports, newest first",
  },

  save: {
    method: 'PUT',
    path: '/rides/:id/report',
    pathParams: rideIdSchema,
    body: rideReportInputSchema,
    responses: {
      /** Writes the Ride's report, or replaces it. Returns the Ride with its report and route. */
      200: dataEnvelope(rideSchema),
      /** `:id` is not a UUID, or the text is blank or too long. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** No such Ride in the Member's log, or its route was deleted. */
      404: errorBodySchema,
    },
    summary: 'Write or edit the Ride report on one of your Rides',
  },

  delete: {
    method: 'DELETE',
    path: '/rides/:id/report',
    pathParams: rideIdSchema,
    body: c.noBody(),
    responses: {
      /** Returns the Ride without a report. Deleting a report that doesn't exist is not an error. */
      200: dataEnvelope(rideSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** No such Ride in the Member's log, or its route was deleted. */
      404: errorBodySchema,
    },
    summary: 'Delete the Ride report on one of your Rides',
  },
});
