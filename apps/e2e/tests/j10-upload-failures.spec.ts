import { expect, test } from '@e2e/fixtures';
import { GHAT_LOOP_GPX, pickRouteTags } from '@e2e/upload';

// J10: when an upload can't go through, the contributor is told why.
const MAX_GPX_BYTES = 10 * 1024 * 1024;

test.beforeEach(async ({ page, member }) => {
  void member;
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();
});

test('a file that is not a GPX file is refused', async ({ page }) => {
  await page.getByLabel('GPX file').setInputFiles({
    name: 'notes.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from('Ride notes, not a recording.'),
  });

  await expect(page.getByText("This file isn't a GPX file.")).toBeVisible();
});

test('a file of the wrong kind is refused', async ({ page }) => {
  await page.getByLabel('GPX file').setInputFiles({
    name: 'ride.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hello'),
  });

  await expect(page.getByText('Choose a .gpx file.')).toBeVisible();
});

test('a file over the size limit is refused', async ({ page }) => {
  await page.getByLabel('GPX file').setInputFiles({
    name: 'huge.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.alloc(MAX_GPX_BYTES + 1),
  });

  await expect(page.getByText('This GPX file is over the 10 MB upload limit.')).toBeVisible();
});

test('an upload after the session ended asks the contributor to sign in again', async ({
  page,
  context,
}) => {
  await page.getByLabel('GPX file').setInputFiles(GHAT_LOOP_GPX);
  await page.getByLabel('Name').fill('Ghat loop');
  await pickRouteTags(page);

  // The session runs out while the form is open.
  await context.clearCookies();
  await page.getByRole('button', { name: 'Upload route' }).click();

  await expect(
    page.getByRole('alert').filter({ hasText: 'You were signed out. Sign in again' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/upload$/);
});
