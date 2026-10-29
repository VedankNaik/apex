import { openRoutesCollection } from './routes-collection';

/**
 * One per app: what the map has fetched outlives any single viewport, and the
 * detail page opens a route straight from it. Opened before the app renders,
 * so a route stored on an earlier visit is there on the first frame — offline
 * too.
 */
export const routesCollection = await openRoutesCollection();
