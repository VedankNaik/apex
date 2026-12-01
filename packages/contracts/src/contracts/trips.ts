import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  dataEnvelope,
  errorBodySchema,
  shareTokenParamsSchema,
  sharedTripSchema,
  tripDaysBodySchema,
  tripIdSchema,
  tripNameBodySchema,
  tripSchema,
  tripStartDateBodySchema,
  tripSummarySchema,
} from '@/schemas';

const c = initContract();

/**
 * A Member's Trips. Private: every `/trips` endpoint acts on the signed-in
 * Member's own Trips, and another Member's Trip is a 404, so its existence
 * never shows. A Trip's owner can share it read-only under a secret token.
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

  setStartDate: {
    method: 'PUT',
    path: '/trips/:id/start-date',
    pathParams: tripIdSchema,
    body: tripStartDateBodySchema,
    responses: {
      200: dataEnvelope(tripSchema),
      /** Not a real day as `YYYY-MM-DD`, nor null. */
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
      /** The Trip changed after the copy `basedOn` names. Nothing is saved. */
      409: errorBodySchema,
    },
    summary: "Set or clear the date a Trip's first day falls on",
  },

  share: {
    method: 'POST',
    path: '/trips/:id/share',
    pathParams: tripIdSchema,
    body: c.noBody(),
    responses: {
      /** The Trip with its `shareToken`: the one it had, or a new one if it had none. */
      200: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Make a read-only share link for a Trip',
  },

  unshare: {
    method: 'DELETE',
    path: '/trips/:id/share',
    pathParams: tripIdSchema,
    body: c.noBody(),
    responses: {
      /** The Trip with no `shareToken`; the old link no longer opens it. */
      200: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: "Turn off a Trip's share link",
  },

  getShared: {
    method: 'GET',
    path: '/shared-trips/:token',
    pathParams: shareTokenParamsSchema,
    responses: {
      200: dataEnvelope(sharedTripSchema),
      400: errorBodySchema,
      /** No Trip is shared under this token: it was turned off, or never existed. */
      404: errorBodySchema,
    },
    summary: 'A shared Trip, read-only and public',
  },

  copyShared: {
    method: 'POST',
    path: '/shared-trips/:token/copy',
    pathParams: shareTokenParamsSchema,
    body: c.noBody(),
    responses: {
      /** A new Trip of the signed-in Member's own, with the same name and days. */
      201: dataEnvelope(tripSchema),
      400: errorBodySchema,
      401: errorBodySchema,
      404: errorBodySchema,
    },
    summary: "Copy a shared Trip into the Member's own Trips",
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
