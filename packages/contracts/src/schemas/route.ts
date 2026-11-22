import { z } from 'zod';
import {
  bboxQueryParamSchema,
  calendarDateSchema,
  numericParam,
  pointQueryParamSchema,
  slugSchema,
  stringListParam,
  uuidSchema,
} from './common';
import { lineStringSchema, positionSchema } from './geometry';
import { nearMeRadiusParamSchema } from './near-me';
import { ratingSummarySchema } from './review';
import { rideDateSchema } from './ride-date';
import { routeTagSchema, tagRefSchema } from './tag';
import { contributorSchema } from './user';

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;
export const MAX_ROUTE_NAME_LENGTH = 120;
export const MAX_ROUTE_DESCRIPTION_LENGTH = 2000;
/** Upload ceiling for a GPX file (ADR-0009). */
export const MAX_GPX_BYTES = 10 * 1024 * 1024;
/** Most waypoints a route plan may pass through (ADR-0011). */
export const MAX_WAYPOINTS = 25;

/**
 * A route as the API returns it. Listing and detail share one shape: the web app
 * caches routes in TanStack DB and filters by tag and viewport offline, which
 * only works if a listed route already carries its geometry and tags.
 */
export const routeSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  geometry: lineStringSchema,
  distanceKm: z.number().nonnegative(),
  elevationGainM: z.number().int().nonnegative(),
  /**
   * Elevation in metres at each point of `geometry`, index for index — what the
   * elevation profile is drawn from. Null when the GPX recorded no elevation at
   * some point.
   */
  elevationsM: z.array(z.number()).nullable(),
  gpxUrl: z.string().url(),
  tags: z.array(routeTagSchema),
  contributor: contributorSchema,
  rating: ratingSummarySchema,
  /** How many Rides Members have logged of this route. Public; the Rides themselves are not. */
  riddenCount: z.number().int().nonnegative(),
  /**
   * The ride date of the route's newest Ride report, or null if it has none —
   * what a card's "Latest report" badge is drawn from.
   */
  latestReportDate: calendarDateSchema.nullable(),
  /**
   * How close the route's line passes to the `near` point, in km to one
   * decimal place. Only on a listing searched with `near`.
   */
  awayKm: z.number().nonnegative().optional(),
  createdAt: z.string().datetime(),
});

export type Route = z.infer<typeof routeSchema>;

/**
 * A reference to one route by id — the `:id` path param, and the body
 * `DELETE /routes/:id` echoes back.
 */
export const routeIdSchema = z.object({ id: uuidSchema });

/** Query params for `GET /routes`. */
export const listRoutesQuerySchema = z.object({
  /** Map viewport — `minLon,minLat,maxLon,maxLat`. */
  bbox: bboxQueryParamSchema.optional(),
  /** Tag value slugs; a route must carry all of them to match. */
  tags: stringListParam(slugSchema).optional(),
  /** Restrict to one contributor's uploads — what the `/profile` page lists. */
  contributorId: uuidSchema.optional(),
  /**
   * A rider's point, `lon,lat`. Keeps routes whose line passes within
   * `radiusKm` of it, nearest first, each with its `awayKm`.
   */
  near: pointQueryParamSchema.optional(),
  /** How far from `near` to search; `DEFAULT_NEAR_ME_RADIUS_KM` if left out. Ignored without `near`. */
  radiusKm: nearMeRadiusParamSchema.optional(),
  limit: numericParam((n) => n.int().min(1).max(MAX_PAGE_SIZE)).default(DEFAULT_PAGE_SIZE),
  offset: numericParam((n) => n.int().min(0)).default(0),
});

export type ListRoutesQuery = z.infer<typeof listRoutesQuerySchema>;

/**
 * The non-file half of the `POST /routes` multipart body. Split out so the same
 * rules type the client call and validate the parsed form fields on the server —
 * the GPX file itself is handled by Multer, not by Zod.
 */
export const uploadRouteMetadataSchema = z.object({
  name: z.string().trim().min(1).max(MAX_ROUTE_NAME_LENGTH),
  description: z.string().trim().max(MAX_ROUTE_DESCRIPTION_LENGTH).optional(),
  /** `category-slug/value-slug` references — see `tagRefSchema`. */
  tags: stringListParam(tagRefSchema).default([]),
  /**
   * Made up by the client for one upload and sent again on every retry of it.
   * The API publishes at most one live route per contributor and key, so a
   * retry after a dropped connection returns the route instead of a duplicate.
   */
  clientId: uuidSchema.optional(),
  /**
   * The day it was ridden, sent for a Recording only. Publishing it also logs
   * the contributor's Ride of the new route on that day. The API takes the
   * client's word that the GPX is a Recording: nothing in the file can prove
   * it, and the Ride it logs is one the contributor could log with
   * `POST /routes/:id/rides` anyway. Left out, no Ride is logged.
   */
  rideDate: rideDateSchema.optional(),
});

export type UploadRouteMetadata = z.infer<typeof uploadRouteMetadataSchema>;

/** The full `POST /routes` multipart body: the recorded GPX plus its metadata. */
export type UploadRouteBody = z.input<typeof uploadRouteMetadataSchema> & {
  gpx: File;
};

/** Body of `POST /routes/plan`: the points the route must pass through, in order. */
export const planRouteBodySchema = z.object({
  waypoints: z
    .array(positionSchema)
    .min(2, 'A route needs at least two waypoints')
    .max(MAX_WAYPOINTS, `A route can have at most ${MAX_WAYPOINTS} waypoints`),
});

export type PlanRouteBody = z.infer<typeof planRouteBodySchema>;

/**
 * A road-following route worked out from waypoints, before it is published.
 * Elevation is always present: a plan that can't look it up fails instead.
 */
export const plannedRouteSchema = z.object({
  geometry: lineStringSchema,
  distanceKm: z.number().nonnegative(),
  elevationGainM: z.number().int().nonnegative(),
  elevationsM: z.array(z.number()),
  /** The GPX generated for this path, stored the way an upload is. */
  gpxUrl: z.string().url(),
});

export type PlannedRoute = z.infer<typeof plannedRouteSchema>;

/** Longest link the import accepts. Long Google Maps links run to a few hundred characters. */
export const MAX_IMPORT_LINK_LENGTH = 2048;

/** Body of `POST /routes/import-link`: a pasted Google Maps directions link. */
export const importLinkBodySchema = z.object({
  url: z.string().trim().min(1, 'Paste a link').max(MAX_IMPORT_LINK_LENGTH),
});

export type ImportLinkBody = z.infer<typeof importLinkBodySchema>;
