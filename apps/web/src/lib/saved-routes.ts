import type { Route } from '@apex/contracts';

/** The query key the signed-in Member's saved routes are cached under. */
export const savedRoutesKey = ['saved-routes'] as const;

/** Shown beside a disabled heart when there's no connection to save over. */
export const SAVE_OFFLINE_MESSAGE = 'Saving needs a connection.';

/** `saved` with `route` first, as the API lists the most recently saved first. */
export function withSavedRoute(saved: Route[], route: Route): Route[] {
  return [route, ...saved.filter((r) => r.id !== route.id)];
}

/** Why a save or un-save failed, in words the Member can act on. */
export function saveRouteErrorMessage(): string {
  return "Couldn't update your saved routes. Try again in a moment.";
}
