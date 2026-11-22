import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  dataEnvelope,
  errorBodySchema,
  tripDaysBodySchema,
  tripIdSchema,
  tripNameBodySchema,
  tripSchema,
  tripSummarySchema,
} from '@/schemas';

const c = initContract();

/**
 * A Member's Trips. Private: every endpoint acts on the signed-in Member's
 * own Trips, and another Member's Trip is a 404, so its existence never shows.
 */
export const tripsContract = c.router({
  list: {
    method: 'GET',
    path: '/trips',
    responses: {
      /** Most recently changed first. */
      200: dataEnvelope(z.array(tripSummarySchema)),
      401: errorBodySchema,
    },
    summary: "The signed-in Member's Trips",
  },

  create: {
    method: 'POST',
    path: '/trips',
    body: tripNameBodySchema,
    responses: {
      /** A new Trip has no days yet. */
      201: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
    },
    summary: 'Start a Trip',
  },

  get: {
    method: 'GET',
    path: '/trips/:id',
    pathParams: tripIdSchema,
    responses: {
      200: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'A Trip with its days',
  },

  rename: {
    method: 'PATCH',
    path: '/trips/:id',
    pathParams: tripIdSchema,
    body: tripNameBodySchema,
    responses: {
      200: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Rename a Trip',
  },

  setDays: {
    method: 'PUT',
    path: '/trips/:id/days',
    pathParams: tripIdSchema,
    body: tripDaysBodySchema,
    responses: {
      200: dataEnvelope(tripSchema),
      /** Too many days or Routes, an empty day, or an id that isn't a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
      /** The Trip changed after the copy `basedOn` names. Nothing is saved. */
      409: errorBodySchema,
      /** A Route that doesn't exist, or one deleted that wasn't in the Trip already. */
      422: errorBodySchema,
    },
    summary: "Replace a Trip's days in full",
  },

  delete: {
    method: 'DELETE',
    path: '/trips/:id',
    pathParams: tripIdSchema,
    body: c.noBody(),
    responses: {
      200: dataEnvelope(tripIdSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Delete a Trip',
  },
});
