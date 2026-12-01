import { expect, test } from '@e2e/fixtures';
import { openFilters } from '@e2e/map';
import type { Locator } from '@playwright/test';

/**
 * The seeded routes among `items`. Journeys share one database, and some
 * upload routes near Pune (J14), so those are left out rather than assumed absent.
 */
const seeded = (items: Locator) =>
  items.filter({ hasText: /^(Tamhini Ghat|Malshej Ghat|Alibag to Murud) — / });

// The rider stands in Pune; the browser hands their position to the app.
test.use({
  geolocation: { latitude: 18.5204, longitude: 73.8567 },
  permissions: ['geolocation'],
});

// J22: a rider finds routes near their location, then narrows by distance and tag.
test('a rider finds routes near their location, nearest first', async ({ page }) => {
  await page.goto('/');
  const panel = await openFilters(page);

  await panel.getByRole('button', { name: 'Use my location' }).click();

  // Seeded routes passing within 100 km of Pune, nearest first.
  const nearRoutes = seeded(
    panel.getByRole('list', { name: 'Routes near you' }).getByRole('listitem'),
  );
  await expect(nearRoutes).toHaveText([
    /^Tamhini Ghat — Pune to Mangaon7\.6 km away$/,
    /^Malshej Ghat — Murbad to Otur83 km away$/,
    /^Alibag to Murud — Konkan coast97 km away$/,
  ]);

  await panel
    .getByRole('group', { name: 'Distance' })
    .getByRole('button', { name: '25 km' })
    .click();
  await expect(nearRoutes).toHaveText([/^Tamhini Ghat — Pune to Mangaon/]);

  await panel
    .getByRole('group', { name: 'Distance' })
    .getByRole('button', { name: '100 km' })
    .click();
  await panel
    .getByRole('group', { name: 'Scenery' })
    .getByRole('button', { name: 'Coastal', exact: true })
    .click();
  await expect(nearRoutes).toHaveText([/^Alibag to Murud — Konkan coast/]);

  await nearRoutes.getByRole('link').click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Alibag to Murud — Konkan coast' }),
  ).toBeVisible();
});
