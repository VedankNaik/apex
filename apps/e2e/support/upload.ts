import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';

/** A short GPX recording on disk, near the Agumbe Ghat. */
export const GHAT_LOOP_GPX = resolve(__dirname, '..', 'fixtures', 'ghat-loop.gpx');

/** One tag in each of the 8 categories, as a contributor picks them on the upload form. */
export const ROUTE_TAGS = [
  ['Road type', 'Ghat road'],
  ['Surface', 'Good tarmac'],
  ['Scenery', 'Ghats/hills'],
  ['Traffic', 'Low'],
  ['Twistiness', 'Twisty'],
  ['Fuel stops', 'Moderate (~50km)'],
  ['Best season', 'Winter'],
  ['Difficulty', 'Moderate'],
] as const;

/** Picks `ROUTE_TAGS` on the upload form. */
export async function pickRouteTags(page: Page): Promise<void> {
  for (const [category, label] of ROUTE_TAGS) {
    await page
      .getByRole('group', { name: category })
      .getByRole('button', { name: label, exact: true })
      .click();
  }
}

/**
 * A GPX recording of a straight three-point line starting at `lat`, `lon`, held
 * in memory, so a journey can put a route exactly where it wants one. It carries
 * elevation, since a GPX without it is sent to the elevation provider (ADR-0011)
 * and journeys make no network calls beyond the app.
 */
export function gpxAt(lat: number, lon: number) {
  const points = [0, 1, 2]
    .map(
      (step) =>
        `<trkpt lat="${lat + step * 0.004}" lon="${lon + step * 0.004}"><ele>${100 + step}</ele></trkpt>`,
    )
    .join('');
  return {
    name: 'ride.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(
      `<?xml version="1.0"?><gpx version="1.1" creator="Apex e2e" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${points}</trkseg></trk></gpx>`,
    ),
  };
}

/** Uploads a route through the form, and waits for its page. */
export async function publishRoute(
  page: Page,
  route: { name: string; gpx: ReturnType<typeof gpxAt> },
): Promise<void> {
  await page.goto('/upload');
  await page.getByLabel('GPX file').setInputFiles(route.gpx);
  await page.getByLabel('Name').fill(route.name);
  await pickRouteTags(page);
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page.getByRole('heading', { level: 1, name: route.name })).toBeVisible();
}
