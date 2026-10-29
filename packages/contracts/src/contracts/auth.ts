import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { dataEnvelope, errorBodySchema, userSchema } from '@/schemas';

const c = initContract();

/**
 * The query param the OAuth callback adds to the frontend URL when sign-in
 * fails or is cancelled, e.g. `/?auth_error=google`.
 */
export const AUTH_ERROR_PARAM = 'auth_error';

/**
 * The JWT travels in an httpOnly cookie (ADR-0002/0008), so no endpoint here
 * returns or accepts a token — the browser attaches it and the two OAuth
 * endpoints answer with a redirect rather than a body.
 */
export const authContract = c.router({
  google: {
    method: 'GET',
    path: '/auth/google',
    query: z.object({
      /**
       * Frontend path to land on once signed in, e.g. `/upload`. It rides
       * through Google as the OAuth `state`; anything off the frontend's own
       * origin lands on `/` instead.
       */
      returnTo: z.string().optional(),
    }),
    responses: {
      302: c.noBody(),
    },
    summary: 'Redirect to Google for consent',
  },

  googleCallback: {
    method: 'GET',
    path: '/auth/google/callback',
    query: z.object({
      code: z.string().optional(),
      state: z.string().optional(),
      /** Google sends this instead of `code` when the rider denies consent. */
      error: z.string().optional(),
    }),
    responses: {
      // Redirect on failure too, not a JSON envelope: the rider's browser is
      // sitting on this URL, so an error body would render as raw text in the
      // tab. Failures come back as a query param on the frontend redirect.
      302: c.noBody(),
    },
    summary:
      'Complete the OAuth exchange, set the session cookie, redirect to the page the rider signed in from',
  },

  me: {
    method: 'GET',
    path: '/auth/me',
    responses: {
      200: dataEnvelope(userSchema),
      401: errorBodySchema,
    },
    summary: 'The signed-in rider',
  },

  logout: {
    method: 'POST',
    path: '/auth/logout',
    body: c.noBody(),
    responses: {
      200: dataEnvelope(z.object({ success: z.literal(true) })),
    },
    summary: 'Clear the session cookie',
  },
});
