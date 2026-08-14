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
