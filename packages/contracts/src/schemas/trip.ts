import { z } from 'zod';
import { uuidSchema } from './common';
import { routeSchema } from './route';

export const MAX_TRIP_NAME_LENGTH = 80;
/** Most days one Trip can plan. */
export const MAX_TRIP_DAYS = 30;
/** Most Routes one Trip can hold, across all its days. */
export const MAX_TRIP_ROUTES = 60;

const tripNameSchema = z
  .string()
  .trim()
  .min(1, 'Name your trip')
  .max(MAX_TRIP_NAME_LENGTH, `A trip name can be at most ${MAX_TRIP_NAME_LENGTH} characters`);

/** A reference to one Trip by id: the `:id` path param, and what deleting one echoes. */
export const tripIdSchema = z.object({ id: uuidSchema });

/** Body of `POST /trips` and `PATCH /trips/:id`. */
export const tripNameBodySchema = z.object({ name: tripNameSchema });

export type TripNameBody = z.infer<typeof tripNameBodySchema>;

/**
 * Body of `PUT /trips/:id/days`: every day's Routes, in order, replacing the
 * Trip's days in full. A day with no Routes is left out rather than sent empty.
 */
export const tripDaysBodySchema = z.object({
  /**
   * The `updatedAt` of the copy these days were edited from. When the Trip has
   * changed since, on another device say, the save is refused rather than
   * overwriting that change. Left out, the days replace whatever is there.
   */
  basedOn: z.string().datetime().optional(),
  days: z
    .array(z.array(uuidSchema).min(1, 'A day needs at least one route'))
    .max(MAX_TRIP_DAYS, `A trip can have at most ${MAX_TRIP_DAYS} days`)
    .refine((days) => days.flat().length <= MAX_TRIP_ROUTES, {
      message: `A trip can have at most ${MAX_TRIP_ROUTES} routes`,
    }),
});

export type TripDaysBody = z.infer<typeof tripDaysBodySchema>;

/** What a Trip shows of each Route: enough to total a day and navigate it. */
export const tripRouteSchema = routeSchema.pick({
  id: true,
  name: true,
  distanceKm: true,
  elevationGainM: true,
  geometry: true,
  gpxUrl: true,
});

export type TripRoute = z.infer<typeof tripRouteSchema>;

/**
 * One Route on one day. `route` is null once its contributor deleted it: the
 * entry stays so the Member sees the gap, as "route removed".
 */
export const tripEntrySchema = z.object({
  routeId: uuidSchema,
  route: tripRouteSchema.nullable(),
});

export type TripEntry = z.infer<typeof tripEntrySchema>;

/** A Member's Trip: its days in order, each a list of entries in order. */
export const tripSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  days: z.array(z.array(tripEntrySchema)),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Trip = z.infer<typeof tripSchema>;

/** A Trip in the Member's list of Trips. */
export const tripSummarySchema = z.object({
  id: uuidSchema,
  name: z.string(),
  dayCount: z.number().int().nonnegative(),
  routeCount: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
});

export type TripSummary = z.infer<typeof tripSummarySchema>;
