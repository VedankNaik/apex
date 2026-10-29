import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import type { ClientInferResponses } from '@ts-rest/core';
import { AUTH_ERROR_PARAM, type contract, type User } from '@apex/contracts';
import { api, API_BASE_URL, ApiError } from './api';

/** The signed-in rider from `GET /auth/me`; a 401 means nobody is signed in, not an error. */
export function currentUser(response: ClientInferResponses<typeof contract.auth.me>): User | null {
  if (response.status === 200) return response.body.data;
  if (response.status === 401) return null;
  throw new ApiError(response.status);
}

/**
 * Who is signed in, shared by `useAuth` and the guards on signed-in pages. The
 * session cookie rides along on its own, so a refresh signs the rider back in.
 */
export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'],
  queryFn: async () => currentUser(await api.auth.me()),
});

/**
 * Guards a page only a signed-in contributor can open: lets a signed-in rider
 * through, and sends anyone else to sign in and then back to `returnTo`.
 */
export async function requireSignIn(queryClient: QueryClient, returnTo: string): Promise<void> {
  // `fetchQuery`, not `ensureQueryData`: a stale cached rider may have been
  // signed out by an expired cookie since.
  const user = await queryClient.fetchQuery(currentUserQuery);
  // A full page load: `/api` is served by the API, not by this app's router.
  if (!user) throw redirect({ href: signInUrl(returnTo), reloadDocument: true });
}

/**
 * Where the browser goes to sign in: Google's consent screen, by way of the API,
 * which sends the rider back to `returnTo` once signed in.
 */
export function signInUrl(returnTo: string): string {
  return `${API_BASE_URL}/auth/google?${new URLSearchParams({ returnTo })}`;
}

/**
 * When the page loaded is the API's redirect after a failed sign-in, the same
 * page minus the failure flag, so the flag doesn't outlive the notice; null for
 * any other page load.
 */
export function failedSignInLanding(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has(AUTH_ERROR_PARAM)) return null;

  url.searchParams.delete(AUTH_ERROR_PARAM);
  return url.pathname + url.search + url.hash;
}
