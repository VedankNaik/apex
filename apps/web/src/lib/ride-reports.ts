import { MAX_RIDE_REPORT_LENGTH } from '@apex/contracts';

/** The query key a route's Ride reports are cached under. */
export function rideReportsKey(routeId: string) {
  return ['routes', routeId, 'ride-reports'] as const;
}

/** A Ride report this many days old or newer is current: news a rider can still trust. */
export const CURRENT_REPORT_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
/** An average month, so 364 days is 11 months, never 12. */
const DAYS_PER_MONTH = 365 / 12;
const DAYS_PER_YEAR = 365;

/** Whole days from one `YYYY-MM-DD` day to another, never below zero. */
function daysSince(rideDate: string, today: string): number {
  // Both read as UTC midnight, so daylight saving can't make a day 23 hours long.
  const days = Math.round((Date.parse(today) - Date.parse(rideDate)) / DAY_MS);
  // The API accepts a date some time zone has reached before the Member's has.
  return Math.max(0, days);
}

function ago(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

/** How long ago a Ride report's ride was, from the Member's `today`: "3 days ago". */
export function reportAge(rideDate: string, today: string): string {
  const days = daysSince(rideDate, today);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days <= CURRENT_REPORT_DAYS) return ago(days, 'day');
  if (days < DAYS_PER_YEAR) return ago(Math.floor(days / DAYS_PER_MONTH), 'month');
  return ago(Math.floor(days / DAYS_PER_YEAR), 'year');
}

/** Whether a Ride report's ride was recent enough to trust. */
export function isCurrentReport(rideDate: string, today: string): boolean {
  return daysSince(rideDate, today) <= CURRENT_REPORT_DAYS;
}

/**
 * A route card's "Latest report: 3 days ago" badge, or null when there's no
 * current report. `latestReportDate` is undefined for a route stored on this
 * device before reports existed, which reads as none until it's fetched again.
 */
export function latestReportLabel(
  latestReportDate: string | null | undefined,
  today: string,
): string | null {
  if (!latestReportDate || !isCurrentReport(latestReportDate, today)) return null;
  return `Latest report: ${reportAge(latestReportDate, today)}`;
}

/**
 * Why writing or deleting a Ride report failed, in words the Member can act on.
 * `status` is null when the request never reached the API.
 */
export function rideReportErrorMessage(status: number | null): string {
  if (status === null) return "Couldn't reach Apex. Check your connection and try again.";
  if (status === 400)
    return `Write what the road was like, in ${MAX_RIDE_REPORT_LENGTH} characters or fewer.`;
  if (status === 401) return 'You were signed out. Sign in again, then try again.';
  if (status === 404) return 'This ride or its route no longer exists.';
  return "Something went wrong on our side and your ride report wasn't saved. Try again in a moment.";
}
