import { z } from 'zod';
import { uuidSchema } from './common';
import { routeSchema } from './route';

/** The furthest east any time zone runs ahead of UTC (Line Islands, UTC+14). */
const MAX_UTC_OFFSET_MS = 14 * 60 * 60 * 1000;

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` naming a real day — `2026-11-31` is not one. */
function isCalendarDate(value: string): boolean {
  const match = CALENDAR_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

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
export const rideDateSchema = z
  .string()
  .refine(isCalendarDate, 'Expected a date as YYYY-MM-DD')
  .refine((date) => !isFutureRideDate(date), "A ride date can't be in the future");

/** What a Member sends to log a Ride of a route. */
export const rideInputSchema = z.object({ rideDate: rideDateSchema });

export type RideInput = z.infer<typeof rideInputSchema>;

/** A Ride in its Member's private ride log, with the route ridden. */
export const rideSchema = z.object({
  id: uuidSchema,
  rideDate: z.string().regex(CALENDAR_DATE),
  route: routeSchema,
  createdAt: z.string().datetime(),
});

export type Ride = z.infer<typeof rideSchema>;

/** A reference to one Ride by id — the `:id` path param, and what deleting echoes back. */
export const rideIdSchema = z.object({ id: uuidSchema });
