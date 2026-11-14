import { expect, test } from '@e2e/fixtures';
import { expectRouteDrawn } from '@e2e/map';
import { GHAT_LOOP_GPX, pickRouteTags } from '@e2e/upload';

// J8: a signed-in contributor uploads a GPX, sees the preview, is held to the
// tag rules, and publishes.
test('a member previews, tags and publishes a route', async ({ page, member }) => {
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();

  // Preview: the picked line is drawn before anything is sent.
  await page.getByLabel('GPX file').setInputFiles(GHAT_LOOP_GPX);
  await expectRouteDrawn(page);

  // Validation: no name and no tags.
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page.getByText('Give your route a name.')).toBeVisible();
  await expect(
    page.getByText(
      'Pick at least one tag for Road type, Surface, Scenery, Traffic, Twistiness, Fuel stops, Best season, Difficulty.',
    ),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/upload$/);

  // One tag in each of the 8 categories.
  await page.getByLabel('Name').fill('Ghat loop');
  await page.getByLabel('Description').fill('A short test loop through the ghats.');
  await pickRouteTags(page);

  // Publish: lands on the new route's page.
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Ghat loop' })).toBeVisible();
  await expect(page.getByText(`Shared by ${member.name}`)).toBeVisible();
  await expect(page.getByText('A short test loop through the ghats.')).toBeVisible();
  await expect(page.getByText('Winter', { exact: true })).toBeVisible();
});
