import { expect, test } from '@e2e/fixtures';
import { expectRouteDrawn } from '@e2e/map';
import { pickRouteTags } from '@e2e/upload';

/** Pune to Lonavala, as Google writes it: names in the path, coordinates in `data`. */
const DIRECTIONS_LINK =
  'https://www.google.com/maps/dir/Pune,+Maharashtra/Lonavala,+Maharashtra/@18.6,73.6,10z/data=!4m14!4m13!1m5!1m1!1s0x3bc2bf2e67461101:0x828d43bf9d9ee343!2m2!1d73.8567437!2d18.5204303!1m5!1m1!1s0x3bc2a0d6a8f0a0a9:0x5d2d2d1f9d9d9d9d!2m2!1d73.4061!2d18.7557!3e0';

// J14: a signed-in member pastes a Google Maps directions link, previews the
// imported route, and publishes it through the shared form.
test('a member imports a directions link, previews it and publishes', async ({ page, member }) => {
  await page.goto('/upload');
  await page.getByRole('button', { name: 'Google Maps link' }).click();

  // A link to one place is turned away with a clear message.
  await page
    .getByLabel('Google Maps link', { exact: true })
    .fill('https://www.google.com/maps/place/Pune,+Maharashtra/@18.52,73.85,12z');
  await page.getByRole('button', { name: 'Preview route' }).click();
  await expect(
    page.getByText(
      'This link is a single place. Paste a directions link with at least two places.',
    ),
  ).toBeVisible();

  // A directions link previews the routed line.
  await page.getByLabel('Google Maps link', { exact: true }).fill(DIRECTIONS_LINK);
  await page.getByRole('button', { name: 'Preview route' }).click();
  await expectRouteDrawn(page);

  await page.getByLabel('Name').fill('Pune to Lonavala');
  await pickRouteTags(page);
  await page.getByRole('button', { name: 'Upload route' }).click();

  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pune to Lonavala' })).toBeVisible();
  await expect(page.getByText(`Shared by ${member.name}`)).toBeVisible();
});
