import type { RatingSummary } from '@apex/contracts';

/** The query key a route's reviews are cached under. */
export function reviewsKey(routeId: string) {
  return ['routes', routeId, 'reviews'] as const;
}

/**
 * A route's rating in words: "4.5 (12)". `rating` is undefined for a route
 * stored on this device before ratings existed, which reads as unrated until
 * it's fetched again.
 */
export function ratingLabel(rating: RatingSummary | undefined): string {
  if (!rating || rating.average === null) return 'No ratings yet';
  return `${rating.average.toFixed(1)} (${rating.count})`;
}

/**
 * Why writing or deleting a review failed, in words the Member can act on.
 * `status` is null when the request never reached the API.
 */
export function reviewErrorMessage(status: number | null): string {
  if (status === null) return "Couldn't reach Apex. Check your connection and try again.";
  if (status === 400)
    return 'Pick a rating from 1 to 5 stars, with a review under 2000 characters.';
  if (status === 401) return 'You were signed out. Sign in again, then try again.';
  if (status === 403) return "You can't review your own route.";
  if (status === 404) return 'This route no longer exists.';
  return "Something went wrong on our side and your review wasn't saved. Try again in a moment.";
}
