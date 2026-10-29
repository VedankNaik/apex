import type { CookieOptions } from 'express';
import { isProduction } from '@api/config/env';

/** Name of the httpOnly cookie carrying the session JWT (ADR-0008). */
export const SESSION_COOKIE_NAME = 'apex_session';

/** Passport strategy names, so the guards and the strategies can't drift apart. */
export const JWT_STRATEGY = 'jwt';
export const GOOGLE_STRATEGY = 'google';

/**
 * `httpOnly` keeps the token out of reach of any XSS payload, `sameSite: strict`
 * blocks cross-origin sends, and `secure` is dropped in development because
 * localhost is served over plain HTTP (ADR-0008).
 */
export function sessionCookieOptions(maxAgeMs: number): CookieOptions {
  return { ...clearedSessionCookieOptions(), maxAge: maxAgeMs };
}

/**
 * `clearCookie` only removes a cookie whose attributes match the ones it was
 * set with, so logout repeats everything except the lifetime.
 */
export function clearedSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: isProduction(),
    path: '/',
  };
}

/** Name of the cookie holding the sign-in nonce that the OAuth `state` must match. */
export const OAUTH_STATE_COOKIE_NAME = 'apex_oauth_state';

/** Long enough to get through Google's consent screen, short enough to go stale fast. */
const OAUTH_STATE_TTL_MS = 10 * 60_000;

/**
 * `sameSite: lax`, unlike the session cookie: the callback is a cross-site
 * redirect from Google, and a Strict cookie would not be sent on it.
 */
export function oauthStateCookieOptions(): CookieOptions {
  return { ...clearedOAuthStateCookieOptions(), maxAge: OAUTH_STATE_TTL_MS };
}

export function clearedOAuthStateCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction(),
    path: '/',
  };
}
