import { frontendUrl } from '@api/config/env';

/**
 * The frontend page a rider signed in from, which the OAuth callback sends them
 * back to. It makes a round trip through Google as the OAuth `state`, so it is
 * untrusted on the way back: anything that is not a path on the frontend's own
 * origin falls back to the map, or the callback would be an open redirect.
 */
export function returnPath(returnTo: unknown): string {
  if (typeof returnTo !== 'string' || !returnTo.startsWith('/')) return '/';

  // `//evil.example` and `/\evil.example` start with a slash but name another host.
  const { origin } = new URL(frontendUrl());
  const target = new URL(returnTo, origin);
  return target.origin === origin
    ? target.pathname + target.search + target.hash
    : '/';
}
