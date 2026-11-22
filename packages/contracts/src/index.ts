import { initContract } from '@ts-rest/core';
import {
  authContract,
  contributorsContract,
  placesContract,
  pointsOfInterestContract,
  weatherContract,
  tripsContract,
  reviewsContract,
  rideReportsContract,
  ridesContract,
  routesContract,
  savedRoutesContract,
  tagsContract,
} from '@/contracts';

const c = initContract();

/**
 * The v1 API surface — the single source of truth shared by `@apex/api` and
 * `@apex/web` (ADR-0005).
 *
 * Paths are unprefixed. The server mounts them under the `/api/v1` global prefix
 * and the client points its `baseUrl` at the same place, so the prefix is a
 * deployment concern rather than something baked into every path.
 */
export const contract = c.router({
  routes: routesContract,
  tags: tagsContract,
  auth: authContract,
  contributors: contributorsContract,
  reviews: reviewsContract,
  savedRoutes: savedRoutesContract,
  rides: ridesContract,
  rideReports: rideReportsContract,
  places: placesContract,
  pointsOfInterest: pointsOfInterestContract,
  weather: weatherContract,
  trips: tripsContract,
});

export * from '@/contracts';
export * from '@/schemas';
