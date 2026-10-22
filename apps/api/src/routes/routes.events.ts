/**
 * Domain events `RoutesModule` emits. No subscribers in v1 — activity stream,
 * notifications and audit log subscribe in v2 without touching this module
 * (ADR-0009).
 */

export const ROUTE_CREATED = 'route.created';
export const ROUTE_DELETED = 'route.deleted';

export interface RouteCreatedEvent {
  routeId: string;
  contributorId: string;
}

export interface RouteDeletedEvent {
  routeId: string;
  contributorId: string;
}
