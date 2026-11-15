import { z } from 'zod';
import {
  bboxQueryParamSchema,
  numericParam,
  slugSchema,
  stringListParam,
  uuidSchema,
} from './common';
import { lineStringSchema } from './geometry';
import { ratingSummarySchema } from './review';
import { routeTagSchema, tagRefSchema } from './tag';
import { contributorSchema } from './user';

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;
export const MAX_ROUTE_NAME_LENGTH = 120;
export const MAX_ROUTE_DESCRIPTION_LENGTH = 2000;
/** Upload ceiling for a GPX file (ADR-0009). */
export const MAX_GPX_BYTES = 10 * 1024 * 1024;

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
});

export type UploadRouteMetadata = z.infer<typeof uploadRouteMetadataSchema>;

/** The full `POST /routes` multipart body: the recorded GPX plus its metadata. */
export type UploadRouteBody = z.input<typeof uploadRouteMetadataSchema> & {
  gpx: File;
};
