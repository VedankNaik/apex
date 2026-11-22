import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J24: a rider sees fuel, food, stays, viewpoints and mechanics along a route and toggles each.
test('a rider toggles each kind of place along a route', async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();

  const toggles = page.getByRole('group', { name: 'Places along the route' });
  const markers = (kind: string) => page.locator(`path.point-of-interest-${kind}`);

  // The fake provider puts these beside the start of Agumbe Ghat.
  await expect(toggles.getByRole('button')).toHaveText([
    'Fuel (2)',
    'Food (1)',
    'Stays (1)',
    'Viewpoints (1)',
    'Mechanics (1)',
  ]);
  await expect(markers('fuel')).toHaveCount(2);
  await expect(markers('mechanic')).toHaveCount(1);

  await toggles.getByRole('button', { name: 'Fuel (2)' }).click();
  await expect(markers('fuel')).toHaveCount(0);
  await expect(markers('food')).toHaveCount(1);

  await toggles.getByRole('button', { name: 'Fuel (2)' }).click();
  await expect(markers('fuel')).toHaveCount(2);

  await markers('viewpoint').click();
  await expect(page.locator('.leaflet-popup-content')).toHaveText('Sunset PointViewpoint');
});
