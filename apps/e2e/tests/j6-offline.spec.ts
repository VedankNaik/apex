import { expect, test } from '@e2e/fixtures';
import { AGUMBE, expectRoutesOnMap } from '@e2e/map';

// The service worker is what makes the app work offline, so this journey turns it on.
test.use({ serviceWorkers: 'allow' });

// J6: a rider loads the map once, goes offline, reloads, and still has routes and tiles.
test('a map loaded once still shows routes and tiles offline', async ({ page, context }) => {
  await page.goto(AGUMBE.mapUrl);
  await expect(page.getByText('Loading routes…')).toBeHidden();
  await expectRoutesOnMap(page);
  await expect(page.locator('img.leaflet-tile-loaded').first()).toBeVisible();

  // The first visit loads before the worker takes over, so it keeps nothing: it
  // holds the app once installed, and the tiles of the next view.
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('img.leaflet-tile-loaded').first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys();
        const tiles = names.includes('osm-tiles')
          ? await (await caches.open('osm-tiles')).keys()
          : [];
        return {
          controlled: !!navigator.serviceWorker.controller,
          precached: names.some((name) => name.includes('precache')),
          tiles: tiles.length > 0,
        };
      }),
    )
    .toEqual({ controlled: true, precached: true, tiles: true });

  await context.setOffline(true);
  await page.reload();

  await expectRoutesOnMap(page);
  await expect(page.locator('img.leaflet-tile-loaded').first()).toBeVisible();
  await expect(page.getByText('Could not load routes')).toBeHidden();
});
