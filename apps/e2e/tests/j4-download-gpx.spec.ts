import { readFile } from 'node:fs/promises';
import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J4: a rider downloads a route as a GPX file they can load into a GPS.
test('a rider downloads a route as a GPX file', async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download GPX' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toBe('agumbe-ghat-hebri-to-thirthahalli.gpx');
  const gpx = await readFile((await file.path())!, 'utf8');
  expect(gpx).toMatch(/^<\?xml/);
  expect(gpx).toContain('<gpx');
  expect(gpx).toContain('<trkpt');
  await expect(page.getByRole('button', { name: /Download failed/ })).toBeHidden();
});
