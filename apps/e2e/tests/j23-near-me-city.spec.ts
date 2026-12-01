import { expect, test } from '@e2e/fixtures';
import { openFilters } from '@e2e/map';
import type { Locator, Page } from '@playwright/test';

/**
 * The seeded routes among `items`. Journeys share one database, and some
 * upload routes near Lonavala (J14), so those are left out rather than assumed absent.
 */
const seeded = (items: Locator) =>
  items.filter({ hasText: /^(Tamhini Ghat|Malshej Ghat|Alibag to Murud) — / });

// J23: a rider who won't share their location types a city and finds routes near it.
test('a rider who denies location types a city and finds routes near it', async ({ page }) => {
  await denyLocation(page);
  await page.goto('/');
  const panel = await openFilters(page);

  await panel.getByRole('button', { name: 'Use my location' }).click();
  await expect(panel.getByText('Location access is off. Type a city instead.')).toBeVisible();
  const city = panel.getByLabel('Or search from a city');
  await expect(city).toBeFocused();

  await city.fill('Atlantis');
  await panel.getByRole('button', { name: 'Search' }).click();
  await expect(
    panel.getByText('No city called "Atlantis" was found. Check the spelling.'),
  ).toBeVisible();

  await city.fill('Lonavala');
  await panel.getByRole('button', { name: 'Search' }).click();

  await expect(panel.getByText('Within 100 km of Lonavala')).toBeVisible();
  // Seeded routes passing within 100 km of Lonavala, nearest first.
  await expect(
    seeded(panel.getByRole('list', { name: 'Routes near you' }).getByRole('listitem')),
  ).toHaveText([
    /^Tamhini Ghat — Pune to Mangaon28 km away$/,
    /^Alibag to Murud — Konkan coast53 km away$/,
    /^Malshej Ghat — Murbad to Otur55 km away$/,
  ]);
});

/** The browser answers every location request with "denied", as when a rider refuses. */
async function denyLocation(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(_success: PositionCallback, failure: PositionErrorCallback) {
          failure({
            code: 1,
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
            message: 'User denied Geolocation',
          } as GeolocationPositionError);
        },
      },
    });
  });
}
