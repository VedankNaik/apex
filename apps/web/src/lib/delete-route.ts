/**
 * Why a delete failed, in words the contributor can act on. `status` is null
 * when the request never reached the API. A 404 isn't a failure: the route is
 * gone either way.
 */
export function deleteRouteErrorMessage(status: number | null): string {
  if (status === null) return "Couldn't reach Apex. Check your connection and try again.";
  if (status === 401) return 'You were signed out. Sign in again, then delete the route.';
  if (status === 403) return 'Only the contributor who uploaded this route can delete it.';
  return "Something went wrong on our side and the route wasn't deleted. Try again in a moment.";
}
