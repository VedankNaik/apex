import { errorBodySchema, type PlannedRoute, type Position } from '@apex/contracts';
import { api } from './api';
import type { GpxPreview } from './gpx-preview';

export type LoadedPlan =
  | {
      ok: true;
      file: File;
      preview: Extract<GpxPreview, { ok: true }>;
      distanceKm: number;
      elevationGainM: number;
    }
  | { ok: false; error: string };

export const UNREACHABLE = "Couldn't reach Apex. Check your connection and try again.";

/**
 * Fetches the GPX the API stored for a planned route, so the upload form sends
 * it like any file the contributor picked.
 */
export async function loadPlannedRoute(planned: PlannedRoute): Promise<LoadedPlan> {
  try {
    const gpx = await fetch(planned.gpxUrl);
    if (!gpx.ok) throw new Error(`GPX fetch answered ${gpx.status}`);
    const file = new File([await gpx.blob()], 'route.gpx', { type: 'application/gpx+xml' });
    return {
      ok: true,
      file,
      preview: { ok: true, geometry: planned.geometry },
      distanceKm: planned.distanceKm,
      elevationGainM: planned.elevationGainM,
    };
  } catch {
    return { ok: false, error: "Couldn't load the planned route. Try again." };
  }
}

/**
 * Asks the API to snap the waypoints to roads. Every failure comes back as a
 * message fit to show as is; nothing is stored unless the plan succeeds.
 */
export async function planRoute(waypoints: Position[]): Promise<LoadedPlan> {
  let response;
  try {
    response = await api.routes.plan({ body: { waypoints } });
  } catch {
    return { ok: false, error: UNREACHABLE };
  }
  if (response.status !== 200) {
    return { ok: false, error: planErrorMessage(response.status, response.body) };
  }
  return loadPlannedRoute(response.body.data);
}

/** Why a plan was turned away, in words the contributor can act on. */
export function planErrorMessage(status: number, body: unknown): string {
  const error = errorBodySchema.safeParse(body);
  const reason = error.success ? error.data.error.message : null;

  // The API words a 502 for the contributor ("try again").
  if (status === 502) {
    return reason ?? "Couldn't plan the route just now. Try again.";
  }
  if (status === 401) return 'You were signed out. Sign in again, then draw your route.';
  if (status === 400) return reason ?? "That route can't be planned. Check your waypoints.";
  return "Something went wrong on our side and the route wasn't planned. Try again in a moment.";
}
