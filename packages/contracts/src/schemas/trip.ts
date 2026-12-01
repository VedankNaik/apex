import { z } from 'zod';
import { calendarDateSchema, uuidSchema } from './common';
import { routeSchema } from './route';
import { contributorSchema } from './user';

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

/**
 * The `updatedAt` of the copy of a Trip an edit was made from. When the Trip
 * has changed since, on another device say, the save is refused rather than
 * overwriting that change. Left out, the edit replaces whatever is there.
 */
const basedOnSchema = z.string().datetime().optional();

/** Body of `POST /trips` and `PATCH /trips/:id`. */
export const tripNameBodySchema = z.object({ name: tripNameSchema });

export type TripNameBody = z.infer<typeof tripNameBodySchema>;

/**
 * Body of `PUT /trips/:id/start-date`: the date of the Trip's day 1, each day
 * after it one day later, or null to take the date off. Any real day is
 * taken, past ones too: a Trip already under way still has its later days.
 */
export const tripStartDateBodySchema = z.object({
  basedOn: basedOnSchema,
  startDate: calendarDateSchema.nullable(),
});

export type TripStartDateBody = z.infer<typeof tripStartDateBodySchema>;

/**
 * Body of `PUT /trips/:id/days`: every day's Routes, in order, replacing the
 * Trip's days in full. A day with no Routes is left out rather than sent empty.
 */
export const tripDaysBodySchema = z.object({
  basedOn: basedOnSchema,
  days: z
    .array(z.array(uuidSchema).min(1, 'A day needs at least one route'))
    .max(MAX_TRIP_DAYS, `A trip can have at most ${MAX_TRIP_DAYS} days`)
    .refine((days) => days.flat().length <= MAX_TRIP_ROUTES, {
      message: `A trip can have at most ${MAX_TRIP_ROUTES} routes`,
    }),
});

export type TripDaysBody = z.infer<typeof tripDaysBodySchema>;

/**
 * What a Trip shows of each Route: enough to total a day, navigate it, and
 * warn of the monsoon from its tags.
 */
export const tripRouteSchema = routeSchema.pick({
  id: true,
  name: true,
  distanceKm: true,
  elevationGainM: true,
  geometry: true,
  gpxUrl: true,
  tags: true,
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

/** Random bytes in a share token: too many to guess. */
export const SHARE_TOKEN_BYTES = 24;

/**
 * The secret in a Trip's share link: `SHARE_TOKEN_BYTES` as base64url, so 32
 * URL-safe characters. A path param, so it is checked before any lookup.
 */
export const shareTokenSchema = z
  .string()
  .regex(new RegExp(`^[A-Za-z0-9_-]{${(SHARE_TOKEN_BYTES / 3) * 4}}$`), 'Not a share link');

/** The `:token` path param of a shared Trip. */
export const shareTokenParamsSchema = z.object({ token: shareTokenSchema });

/** A Member's Trip: its days in order, each a list of entries in order. */
export const tripSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  /** The date of day 1, `YYYY-MM-DD`, or null while none is set. */
  startDate: calendarDateSchema.nullable(),
  days: z.array(z.array(tripEntrySchema)),
  /** The share link's token while the Trip has one; only its owner sees this. */
  shareToken: shareTokenSchema.nullable(),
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

/**
 * A Trip as its share link shows it to anyone: read-only, with whose plan it
 * is but never their email, and no way back to the Trip itself.
 */
export const sharedTripSchema = z.object({
  name: z.string(),
  startDate: calendarDateSchema.nullable(),
  owner: contributorSchema,
  days: z.array(z.array(tripEntrySchema)),
  updatedAt: z.string().datetime(),
});

export type SharedTrip = z.infer<typeof sharedTripSchema>;
