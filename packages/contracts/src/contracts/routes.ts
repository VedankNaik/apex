import { initContract } from '@ts-rest/core';
import {
  dataEnvelope,
  errorBodySchema,
  importLinkBodySchema,
  listRoutesQuerySchema,
  paginatedEnvelope,
  planRouteBodySchema,
  plannedRouteSchema,
  routeIdSchema,
  routeSchema,
  type UploadRouteBody,
} from '@/schemas';

const c = initContract();

export const routesContract = c.router({
  list: {
    method: 'GET',
    path: '/routes',
    query: listRoutesQuerySchema,
    responses: {
      200: paginatedEnvelope(routeSchema),
      400: errorBodySchema,
    },
    summary: 'List routes, filtered by map viewport and tags',
  },

  get: {
    method: 'GET',
    path: '/routes/:id',
    pathParams: routeIdSchema,
    responses: {
      200: dataEnvelope(routeSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Route detail, including geometry and tags',
  },

  create: {
    method: 'POST',
    path: '/routes',
    // The GPX file rides along with the metadata, so this endpoint alone is
    // multipart. `gpx` is read by Multer; the rest is validated by
    // `uploadRouteMetadataSchema`.
    contentType: 'multipart/form-data',
    body: c.type<UploadRouteBody>(),
    responses: {
      201: dataEnvelope(routeSchema),
      /** Invalid metadata, an unknown tag, or a category left without a tag. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** GPX larger than the upload ceiling (ADR-0009). */
      413: errorBodySchema,
      /** Not a GPX file, or coordinates outside WGS 84 range (ADR-0009). */
      422: errorBodySchema,
      /** The GPX had no elevation and the lookup failed. Nothing is saved; try again. */
      502: errorBodySchema,
    },
    summary: 'Upload a GPX recording as a new route',
  },

  plan: {
    method: 'POST',
    path: '/routes/plan',
    body: planRouteBodySchema,
    responses: {
      200: dataEnvelope(plannedRouteSchema),
      /** Fewer than two or more than `MAX_WAYPOINTS` waypoints, or one out of range. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** The routing or elevation provider failed. Nothing is stored; try again. */
      502: errorBodySchema,
    },
    summary: 'Plan a road-following route from waypoints',
  },

  importLink: {
    method: 'POST',
    path: '/routes/import-link',
    body: importLinkBodySchema,
    responses: {
      200: dataEnvelope(plannedRouteSchema),
      /** Empty, or longer than `MAX_IMPORT_LINK_LENGTH`. A string that isn't a readable link is a 422. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** A single place, too many places, or a link whose places can't be read. Never guessed. */
      422: errorBodySchema,
      /** The link expander, routing or elevation provider failed. Nothing is stored; try again. */
      502: errorBodySchema,
    },
    summary: 'Turn a Google Maps directions link into a planned route',
  },

  delete: {
    method: 'DELETE',
    path: '/routes/:id',
    pathParams: routeIdSchema,
    body: c.noBody(),
    responses: {
      /** Echoes the id of the row that was soft-deleted (ADR-0009). */
      200: dataEnvelope(routeIdSchema),
      /** `:id` is not a UUID. */
      400: errorBodySchema,
      401: errorBodySchema,
      /** Signed in, but not the contributor who uploaded the route. */
      403: errorBodySchema,
      404: errorBodySchema,
    },
    summary: 'Soft-delete a route you uploaded',
  },
});
