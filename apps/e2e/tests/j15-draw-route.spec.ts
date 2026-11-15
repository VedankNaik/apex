import { expect, test } from '@e2e/fixtures';
import { expectRouteDrawn } from '@e2e/map';
import { pickRouteTags } from '@e2e/upload';

// J15: a signed-in member draws a route by tapping waypoints, sees its distance
// and climbing, and publishes it through the shared form.
test('a member draws a route on the map and publishes it', async ({ page, member }) => {
  await page.goto('/upload');
  await page.getByRole('button', { name: 'Draw on map' }).click();

  const map = page.locator('.leaflet-container');
  await expect(page.getByText('Place at least two waypoints.')).toBeVisible();

  await map.click({ position: { x: 120, y: 200 } });
  await map.click({ position: { x: 220, y: 120 } });
  await expect(page.getByTitle(/^Waypoint \d$/)).toHaveCount(2);

  // A wrong tap is undone, and the line comes back once two waypoints are left.
  await map.click({ position: { x: 300, y: 220 } });
  await expect(page.getByTitle(/^Waypoint \d$/)).toHaveCount(3);
  await page.getByRole('button', { name: 'Undo last waypoint' }).click();
  await expect(page.getByTitle(/^Waypoint \d$/)).toHaveCount(2);

  await expectRouteDrawn(page);
  await expect(page.getByRole('status')).toHaveText(/\d+\.\d km · \d+ m climbing/);

  await page.getByLabel('Name').fill('Drawn on the map');
  await pickRouteTags(page);
  await page.getByRole('button', { name: 'Upload route' }).click();

  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Drawn on the map' })).toBeVisible();
  await expect(page.getByText(`Shared by ${member.name}`)).toBeVisible();
});
