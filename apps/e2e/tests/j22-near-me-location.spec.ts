import { expect, test } from '@e2e/fixtures';
import type { Locator, Page } from '@playwright/test';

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
  const nearRoutes = panel.getByRole('list', { name: 'Routes near you' }).getByRole('listitem');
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

/** The filters: always on screen on a desktop, in a drawer on a phone. */
async function openFilters(page: Page): Promise<Locator> {
  // Below Tailwind's `md` breakpoint (768px) the sidebar gives way to the drawer.
  if (page.viewportSize()!.width >= 768) return page.locator('aside');
  await page.getByRole('button', { name: /^Filters/ }).click();
  return page.getByRole('dialog');
}
