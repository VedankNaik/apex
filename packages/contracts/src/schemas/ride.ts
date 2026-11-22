import { z } from 'zod';
import { calendarDateSchema, uuidSchema } from './common';
import { ownRideReportSchema } from './ride-report';
import { routeSchema } from './route';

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

/** What a Member sends to log a Ride of a route. */
export const rideInputSchema = z.object({ rideDate: rideDateSchema });

export type RideInput = z.infer<typeof rideInputSchema>;

/** A Ride in its Member's private ride log, with the route ridden. */
export const rideSchema = z.object({
  id: uuidSchema,
  rideDate: calendarDateSchema,
  route: routeSchema,
  /** The Member's Ride report on this Ride, if they wrote one. */
  report: ownRideReportSchema.nullable(),
  createdAt: z.string().datetime(),
});

export type Ride = z.infer<typeof rideSchema>;

/** A reference to one Ride by id — the `:id` path param, and what deleting echoes back. */
export const rideIdSchema = z.object({ id: uuidSchema });
