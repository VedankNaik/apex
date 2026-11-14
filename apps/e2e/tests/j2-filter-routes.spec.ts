import { expect, test } from '@e2e/fixtures';
import { AGUMBE } from '@e2e/map';
import type { Page } from '@playwright/test';

// J2: a rider filters the map by each tag category. The map opens on a vertex of
// the seeded Agumbe Ghat line, so a tap in its middle lands on that route; a
// filter it matches keeps the route there, and one it doesn't takes it away.

// Each category with a tag Agumbe carries and one it doesn't (see agumbe-ghat.gpx's seed).
const FILTERS = [
  ['Surface', 'Good tarmac', 'Gravel/dirt'],
  ['Scenery', 'Forest', 'Desert'],
  ['Traffic', 'Low', 'High'],
  ['Difficulty', 'Challenging', 'Beginner'],
  ['Best season', 'Avoid monsoon', 'Year-round'],
  ['Fuel stops', 'Sparse (plan ahead)', 'Plentiful (<20km)'],
] as const;

for (const [category, carried, missing] of FILTERS) {
  test(`filtering by ${category} keeps matching routes and hides the rest`, async ({ page }) => {
    await page.goto(AGUMBE.mapUrl);
    await expect(page.getByText('Loading routes…')).toBeHidden();

    await pickFilter(page, category, carried);
    await expect(page.getByText('Loading routes…')).toBeHidden();
    await page.locator('.leaflet-container').click();
    await expect(page.getByRole('link', { name: AGUMBE.name })).toBeVisible();

    // Swap to a tag Agumbe doesn't have: it leaves the map, so the tap finds nothing.
    await pickFilter(page, category, carried);
    await pickFilter(page, category, missing);
    await expect(page.getByText('Loading routes…')).toBeHidden();
    await page.locator('.leaflet-container').click();
    await expect(page.getByRole('link', { name: AGUMBE.name })).toBeHidden();
  });
}

/** Toggles a tag in the filters: always on screen on a desktop, in a drawer on a phone. */
async function pickFilter(page: Page, category: string, label: string): Promise<void> {
  // Below Tailwind's `md` breakpoint (768px) the sidebar gives way to the drawer.
  const inDrawer = page.viewportSize()!.width < 768;
  if (inDrawer) await page.getByRole('button', { name: /^Filters/ }).click();

  const scope = inDrawer ? page.getByRole('dialog') : page.locator('aside');
  await scope
    .getByRole('group', { name: category })
    .getByRole('button', { name: label, exact: true })
    .click();

  if (inDrawer) await page.keyboard.press('Escape');
}
