import { z } from 'zod';
import { calendarDateSchema, uuidSchema } from './common';
import { rideDateSchema } from './ride-date';
import { ownRideReportSchema } from './ride-report';
import { routeSchema } from './route';

/** What a Member sends to log a Ride of a route. */
export const rideInputSchema = z.object({
  rideDate: rideDateSchema,
  /**
   * Made up by the client and kept as the Ride's id, so sending the same Ride
   * again after a dropped connection returns it instead of logging another.
   */
  id: uuidSchema.optional(),
});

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
