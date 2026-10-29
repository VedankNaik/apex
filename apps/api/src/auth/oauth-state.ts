import { randomBytes, timingSafeEqual } from 'node:crypto';
import { frontendUrl } from '@api/config/env';

/**
 * The OAuth `state` Apex sends Google is `<nonce>.<return path>`. The nonce is
 * also set as a cookie on the browser that started the sign-in, so a callback
 * replayed in someone else's browser (login CSRF) carries a state that matches
 * no cookie there. The return path is the frontend page to land on afterwards.
 */

/** A fresh nonce, and the state that carries it to Google and back. */
export function issueOAuthState(returnTo: unknown): {
  nonce: string;
  state: string;
} {
  const nonce = randomBytes(16).toString('base64url');
  return { nonce, state: `${nonce}.${returnPath(returnTo)}` };
}

/** Whether a callback's `state` was issued to the browser holding `nonce`. */
export function stateMatchesNonce(state: unknown, nonce: unknown): boolean {
  if (typeof nonce !== 'string') return false;

  const stateNonce = Buffer.from(splitState(state)?.nonce ?? '');
  const cookieNonce = Buffer.from(nonce);
  return (
    stateNonce.length > 0 &&
    stateNonce.length === cookieNonce.length &&
    timingSafeEqual(stateNonce, cookieNonce)
  );
}

/** The frontend path a callback's `state` asks to return to. */
export function returnPathFromState(state: unknown): string {
  return returnPath(splitState(state)?.returnTo);
}

/** The nonce is base64url, so the first `.` always ends it. */
function splitState(
  state: unknown,
): { nonce: string; returnTo: string } | null {
  if (typeof state !== 'string') return null;
  const dot = state.indexOf('.');
  if (dot === -1) return null;
  return { nonce: state.slice(0, dot), returnTo: state.slice(dot + 1) };
}

/**
 * The return path round-trips through Google, so it is untrusted on the way
 * back: anything that is not a path on the frontend's own origin falls back to
 * the map, or the callback would be an open redirect.
 */
function returnPath(returnTo: unknown): string {
  if (typeof returnTo !== 'string' || !returnTo.startsWith('/')) return '/';

  // `//evil.example` and `/\evil.example` start with a slash but name another host.
  const { origin } = new URL(frontendUrl());
  const target = new URL(returnTo, origin);
  return target.origin === origin
    ? target.pathname + target.search + target.hash
    : '/';
}
