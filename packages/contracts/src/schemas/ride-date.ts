import { calendarDateSchema } from './common';

/** The furthest east any time zone runs ahead of UTC (Line Islands, UTC+14). */
const MAX_UTC_OFFSET_MS = 14 * 60 * 60 * 1000;

/**
 * Whether a `YYYY-MM-DD` ride date is still to come everywhere on Earth. The
 * API can't know the Member's time zone, so a date counts as past once the
 * earliest time zone has reached it; the web app holds its picker to the
 * Member's own today.
 */
export function isFutureRideDate(rideDate: string, now: Date = new Date()): boolean {
  const latestToday = new Date(now.getTime() + MAX_UTC_OFFSET_MS).toISOString().slice(0, 10);
  return rideDate > latestToday;
}

/** The day a Ride happened, `YYYY-MM-DD`, never in the future. */
export const rideDateSchema = calendarDateSchema.refine(
  (date) => !isFutureRideDate(date),
  "A ride date can't be in the future",
);
