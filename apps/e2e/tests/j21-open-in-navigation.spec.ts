import { readFile } from 'node:fs/promises';
import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J21: a rider takes a route to Google Maps for directions, or its exact GPX to a GPX app.
test('a rider opens a route in Google Maps or a GPX app', async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();

  // The link is checked, not followed: Google is outside the app.
  const googleMaps = page.getByRole('link', { name: 'Open in Google Maps' });
  await expect(googleMaps).toHaveAttribute('target', '_blank');
  const directions = new URL((await googleMaps.getAttribute('href'))!);
  expect(`${directions.origin}${directions.pathname}`).toBe('https://www.google.com/maps/dir/');
  expect(directions.searchParams.get('travelmode')).toBe('two-wheeler');
  // Agumbe Ghat starts in Hebri and ends in Thirthahalli.
  expect(directions.searchParams.get('origin')).toMatch(/^13\.4\d*,74\.9\d*$/);
  expect(directions.searchParams.get('destination')).toMatch(/^13\.6\d*,75\.2\d*$/);
  expect(directions.searchParams.get('waypoints')?.split('|')).toHaveLength(9);
  await expect(page.getByText(/Google Maps follows the route approximately/)).toBeVisible();

  // A desktop browser can't share a GPX file with an app, so it downloads.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Open in a GPX app' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('agumbe-ghat-hebri-to-thirthahalli.gpx');
  const gpx = await readFile((await file.path())!, 'utf8');
  expect(gpx).toContain('<trkpt');
});
