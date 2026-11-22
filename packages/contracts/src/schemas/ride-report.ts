import { z } from 'zod';
import { calendarDateSchema, uuidSchema } from './common';
import { contributorSchema } from './user';

/** Longest Ride report, in characters. Short enough to read at a glance. */
export const MAX_RIDE_REPORT_LENGTH = 500;

/** What a Member sends to write or edit the Ride report on one of their Rides. */
export const rideReportInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Write what the road was like')
    .max(
      MAX_RIDE_REPORT_LENGTH,
      `A ride report can be at most ${MAX_RIDE_REPORT_LENGTH} characters`,
    ),
  /**
   * When the Member wrote it, for a report sent later from the Outbox. A report
   * written after it is kept rather than replaced, so an old report queued on
   * one device can't undo a newer edit. Left out, it was written as it is sent.
   */
  writtenAt: z.string().datetime().optional(),
});

export type RideReportInput = z.infer<typeof rideReportInputSchema>;

/** A Ride report as its author sees it on their own Ride. */
export const ownRideReportSchema = z.object({
  id: uuidSchema,
  text: z.string(),
  createdAt: z.string().datetime(),
});

export type OwnRideReport = z.infer<typeof ownRideReportSchema>;

/**
 * A Ride report as anyone reads it on its route: what was said, by whom and on
 * which ride date. The author carries no email, and the Ride itself stays private.
 */
export const rideReportSchema = ownRideReportSchema.extend({
  rideDate: calendarDateSchema,
  author: contributorSchema,
});

export type RideReport = z.infer<typeof rideReportSchema>;
