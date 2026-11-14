import { expect, test } from '@e2e/fixtures';

// J3: a rider taps a route, reads its card, and opens its detail page.
test('tapping a route opens its card, then its detail page', async ({ page }) => {
  // Centred on a point of the seeded Agumbe Ghat line (a vertex of agumbe-ghat.gpx),
  // so a tap in the middle of the map lands on the route.
  await page.goto('/?lat=13.458867&lon=74.996655&zoom=13');
  await expect(page.getByText('Loading routes…')).toBeHidden();
  await page.locator('.leaflet-container').click();

  const name = 'Agumbe Ghat — Hebri to Thirthahalli';
  const card = page.getByRole('link', { name });
  await expect(card).toBeVisible();
  await expect(page.getByText('51.3 km')).toBeVisible();

  await card.click();

  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Shared by Apex')).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '51.3 km' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '721 m' })).toBeVisible();

  // The line is drawn on the map.
  await expect(
    page.locator('.leaflet-overlay-pane path.leaflet-interactive').first(),
  ).toHaveAttribute('d', /M\d/);

  // Every tag, under its category.
  const tags = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name: 'Tags' }) });
  for (const [category, label] of [
    ['Road type', 'Ghat road'],
    ['Surface', 'Good tarmac'],
    ['Scenery', 'Forest'],
    ['Scenery', 'Ghats/hills'],
    ['Traffic', 'Low'],
    ['Twistiness', 'Very twisty'],
    ['Fuel stops', 'Sparse (plan ahead)'],
    ['Best season', 'Avoid monsoon'],
    ['Difficulty', 'Challenging'],
  ]) {
    await expect(tags.getByRole('heading', { name: category })).toBeVisible();
    await expect(tags.getByText(label, { exact: true })).toBeVisible();
  }

  await expect(
    page.getByRole('img', { name: /^Elevation from \d+ m to \d+ m over/ }),
  ).toBeVisible();
});
