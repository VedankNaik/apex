/** The query key the signed-in Member's ride log is cached under. */
export const ridesKey = ['rides'] as const;

/**
 * How many times a route has been ridden, in words. `count` is undefined for a
 * route stored on this device before ridden counts existed, which reads as not
 * ridden until it's fetched again.
 */
export function riddenLabel(count: number | undefined): string {
  if (!count) return 'Not ridden yet';
  if (count === 1) return 'Ridden once';
  return `Ridden ${count} times`;
}

/** `now` as the Member's own calendar day, `YYYY-MM-DD` — what a date input holds. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const rideDateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });

/**
 * A `YYYY-MM-DD` ride date for display. Built as a local date, since parsing
 * the string reads it as UTC midnight, which is the day before west of UTC.
 */
export function formatRideDate(rideDate: string): string {
  const [year, month, day] = rideDate.split('-').map(Number);
  return rideDateFormat.format(new Date(year, month - 1, day));
}

/** Why the picked ride date can't be logged, or null if it can. Both are `YYYY-MM-DD`. */
export function rideDateError(rideDate: string, today: string): string | null {
  if (!rideDate) return 'Pick the day you rode it.';
  if (rideDate > today) return "A ride date can't be in the future.";
  return null;
}

/**
 * Why logging or deleting a Ride failed, in words the Member can act on.
 * `status` is null when the request never reached the API.
 */
export function rideErrorMessage(status: number | null): string {
  if (status === null) return "Couldn't reach Apex. Check your connection and try again.";
  if (status === 400) return "Pick the day you rode it. It can't be in the future.";
  if (status === 401) return 'You were signed out. Sign in again, then try again.';
  if (status === 404) return 'This route or ride no longer exists.';
  // Its client-made id names another Ride; sending it again can't help.
  if (status === 409)
    return 'This ride clashes with one already logged. Discard it and log it again.';
  return "Something went wrong on our side and your ride log wasn't updated. Try again in a moment.";
}
