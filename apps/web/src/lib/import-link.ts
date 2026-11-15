import { errorBodySchema } from '@apex/contracts';
import { api } from './api';
import type { GpxPreview } from './gpx-preview';

export type ImportedLink =
  | { ok: true; file: File; preview: Extract<GpxPreview, { ok: true }> }
  | { ok: false; error: string };

const UNREACHABLE = "Couldn't reach Apex. Check your connection and try again.";

/**
 * Asks the API to plan the route behind a Google Maps directions link, then
 * fetches the GPX it stored for that route, so the upload form sends it like
 * any file the contributor picked. Every failure comes back as a message fit
 * to show as is.
 */
export async function importLink(url: string): Promise<ImportedLink> {
  let response;
  try {
    response = await api.routes.importLink({ body: { url } });
  } catch {
    return { ok: false, error: UNREACHABLE };
  }
  if (response.status !== 200) {
    return { ok: false, error: importLinkErrorMessage(response.status, response.body) };
  }

  const { geometry, gpxUrl } = response.body.data;
  try {
    const gpx = await fetch(gpxUrl);
    if (!gpx.ok) throw new Error(`GPX fetch answered ${gpx.status}`);
    const file = new File([await gpx.blob()], 'route.gpx', { type: 'application/gpx+xml' });
    return { ok: true, file, preview: { ok: true, geometry } };
  } catch {
    return { ok: false, error: "Couldn't load the imported route. Try again." };
  }
}

/** Why an import was turned away, in words the contributor can act on. */
export function importLinkErrorMessage(status: number, body: unknown): string {
  const error = errorBodySchema.safeParse(body);
  const reason = error.success ? error.data.error.message : null;

  // The API words 422s (a single place, an unreadable link) and 502s ("try again") for the contributor.
  if ((status === 422 || status === 502) && reason) return reason;
  if (status === 401) return 'You were signed out. Sign in again, then import your link.';
  if (status === 400) return 'Paste a Google Maps directions link.';
  return "Something went wrong on our side and the link wasn't imported. Try again in a moment.";
}
