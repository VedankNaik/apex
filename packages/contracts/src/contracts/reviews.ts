import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import {
  dataEnvelope,
  errorBodySchema,
  reviewInputSchema,
  reviewSchema,
  routeIdSchema,
} from '@/schemas';

const c = initContract();

/** Reviews of a route. Reading is public; writing acts on the signed-in Member's own review. */
export const reviewsContract = c.router({
  list: {
    method: 'GET',
    path: '/routes/:id/reviews',
    pathParams: routeIdSchema,
    responses: {
      /** Newest first. */
      200: dataEnvelope(z.array(reviewSchema)),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      /** No such route, or it was deleted. */
      404: errorBodySchema,
    },
    summary: "A route's reviews, newest first",
  },

  save: {
    method: 'PUT',
    path: '/routes/:id/review',
    pathParams: routeIdSchema,
    body: reviewInputSchema,
    responses: {
      /** Creates the Member's review, or replaces it if they already wrote one. */
      200: dataEnvelope(reviewSchema),
      /** `:id` is not a UUID, or the rating or text is invalid. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** The route is the Member's own. */
      403: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Write or edit your review of a route',
  },

  delete: {
    method: 'DELETE',
    path: '/routes/:id/review',
    pathParams: routeIdSchema,
    body: c.noBody(),
    responses: {
      /** Echoes the route id. Deleting a review that doesn't exist is not an error. */
      200: dataEnvelope(routeIdSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
    },
    summary: 'Delete your review of a route',
  },
});
