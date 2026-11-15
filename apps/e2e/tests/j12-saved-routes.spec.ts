import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J12: a member saves a route from the map, finds it in their saved list, and un-saves it.
test('a member saves a route from the map, finds it in their saved list and un-saves it', async ({
  page,
  member,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('button', { name: 'Save route' }).click();
  await expect(page.getByRole('button', { name: 'Remove from saved routes' })).toBeVisible();

  // The saved list has it, and it opens its detail page, where the heart still shows it saved.
  await page.goto('/saved');
  await expect(page.getByRole('heading', { level: 1, name: 'Saved routes' })).toBeVisible();
  await page.getByRole('link', { name: new RegExp(AGUMBE.name) }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from saved routes' }).click();
  await expect(page.getByRole('button', { name: 'Save route' })).toBeVisible();

  // Un-saved, it is gone from the list.
  await page.goto('/saved');
  await expect(page.getByText("You haven't saved any routes yet.")).toBeVisible();
});

test('an anonymous rider who taps the heart is sent to sign in', async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);

  const heart = page.getByRole('link', { name: 'Sign in to save this route' });
  await expect(heart).toHaveAttribute('href', /\/api\/v1\/auth\/google\?returnTo=/);
});

test('offline, the heart is disabled and says why', async ({ page, context, member }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  await expect(page.getByRole('button', { name: 'Save route' })).toBeEnabled();

  await context.setOffline(true);

  await expect(page.getByRole('button', { name: 'Save route' })).toBeDisabled();
  await expect(page.getByText('Saving needs a connection.')).toBeVisible();
});
