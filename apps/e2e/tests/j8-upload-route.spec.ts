import { resolve } from 'node:path';
import { expect, test } from '@e2e/fixtures';

const GPX = resolve(__dirname, '..', 'fixtures', 'ghat-loop.gpx');

// J8: a signed-in contributor uploads a GPX, sees the preview, is held to the
// tag rules, and publishes.
test('a member previews, tags and publishes a route', async ({ page, member }) => {
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();

  // Preview: the picked line is drawn before anything is sent.
  await page.getByLabel('GPX file').setInputFiles(GPX);
  await expect(
    page.locator('.leaflet-overlay-pane path.leaflet-interactive').first(),
  ).toHaveAttribute('d', /M\d/);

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
  for (const [category, label] of [
    ['Road type', 'Ghat road'],
    ['Surface', 'Good tarmac'],
    ['Scenery', 'Ghats/hills'],
    ['Traffic', 'Low'],
    ['Twistiness', 'Twisty'],
    ['Fuel stops', 'Moderate (~50km)'],
    ['Best season', 'Winter'],
    ['Difficulty', 'Moderate'],
  ]) {
    await page
      .getByRole('group', { name: category })
      .getByRole('button', { name: label, exact: true })
      .click();
  }

  // Publish: lands on the new route's page.
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Ghat loop' })).toBeVisible();
  await expect(page.getByText(`Shared by ${member.name}`)).toBeVisible();
  await expect(page.getByText('A short test loop through the ghats.')).toBeVisible();
  await expect(page.getByText('Winter', { exact: true })).toBeVisible();
});
