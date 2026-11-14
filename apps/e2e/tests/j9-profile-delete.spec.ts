import { expect, test } from '@e2e/fixtures';
import { tapRouteAt } from '@e2e/map';
import { gpxAt, publishRoute } from '@e2e/upload';

// J9: a contributor finds their route on their profile, deletes it, and it leaves the map.
test('a member sees their route on their profile and deletes it', async ({ page, member }) => {
  // In the Thar desert, far from every seeded route, so a tap in the middle of
  // this map lands on this route alone.
  const name = `Dune run ${member.id.slice(0, 8)}`;
  const mapUrl = '/?lat=26.904&lon=70.904&zoom=13';
  await publishRoute(page, { name, gpx: gpxAt(26.9, 70.9) });

  // It is on the map…
  await tapRouteAt(page, mapUrl);
  await expect(page.getByRole('link', { name })).toBeVisible();

  // …and on their profile.
  await page.goto('/profile');
  await expect(page.getByRole('heading', { level: 1, name: member.name })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Your routes (1)' })).toBeVisible();
  await page.getByRole('link', { name: new RegExp(name) }).click();

  // Deleting takes a confirmation, then lands back on the profile with nothing left.
  await page.getByRole('button', { name: 'Delete route' }).click();
  await expect(page.getByText("Delete this route? It's removed from the map")).toBeVisible();
  await page.getByRole('button', { name: 'Delete route' }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText("You haven't uploaded any routes yet.")).toBeVisible();

  // It is gone from the map.
  await tapRouteAt(page, mapUrl);
  await expect(page.getByRole('link', { name })).toBeHidden();
});
