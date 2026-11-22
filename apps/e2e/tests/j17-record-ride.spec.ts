import { expect, test } from '@e2e/fixtures';
import { installFakeGps, reportPosition } from '@e2e/gps';
import { expectRouteDrawn } from '@e2e/map';
import { pickRouteTags } from '@e2e/upload';

// J17: a signed-in member records a ride from the phone's GPS, reviews the track
// and publishes it. The fake elevation server answers ten times the latitude.
const START = Date.UTC(2026, 10, 19, 6, 0, 0);
const MINUTE = 60_000;

test.beforeEach(async ({ page, member }) => {
  void member;
  await installFakeGps(page);
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();
  await page.getByRole('button', { name: 'Record a ride' }).click();
});

/** Two stretches of road with a minute of no signal between them. */
async function rideWithOneGap(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Start recording' }).click();
  await reportPosition(page, 13.0, 77.0, START);
  await reportPosition(page, 13.1, 77.1, START + 1000);
  await reportPosition(page, 13.2, 77.2, START + MINUTE + 1000);
  await reportPosition(page, 13.3, 77.3, START + MINUTE + 2000);
}

test('a member records a ride, reviews it and publishes it with elevation', async ({
  page,
  member,
}) => {
  await expect(page.getByText('Recording stops when you lock the phone')).toBeVisible();

  await rideWithOneGap(page);
  await expect(page.getByRole('status')).toContainText('Recording · 4 points');
  await expect(page.getByRole('status')).toContainText('1 gap');
  // The screen is held awake while recording, and let go when it stops.
  expect(await page.evaluate(() => window.__fakeGps.screenLocks)).toBe(1);

  await page.getByRole('button', { name: 'Stop recording' }).click();
  expect(await page.evaluate(() => window.__fakeGps.watching)).toBe(false);
  expect(await page.evaluate(() => window.__fakeGps.screenLocks)).toBe(0);
  await expect(page.getByRole('status')).toContainText('Recorded · 4 points');
  await expectRouteDrawn(page);

  await page.getByLabel('Name').fill('Recorded on the bike');
  await pickRouteTags(page);
  await page.getByRole('button', { name: 'Upload route' }).click();

  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Recorded on the bike' })).toBeVisible();
  await expect(page.getByText(`Shared by ${member.name}`)).toBeVisible();
  // The recording carried no altitude; the elevation lookup supplied it.
  await expect(page.getByText('This route was recorded without elevation.')).toBeHidden();
  await expect(page.getByText('Elevation gain').locator('..')).toContainText('3 m');
});

test('a recording with too few points cannot be published', async ({ page }) => {
  await page.getByRole('button', { name: 'Start recording' }).click();
  await reportPosition(page, 13.0, 77.0, START);
  await page.getByRole('button', { name: 'Stop recording' }).click();

  await expect(page.getByText('The recording has fewer than two points.')).toBeVisible();
});

test('a ride recorded with no signal is kept and published once back online', async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await rideWithOneGap(page);
  await page.getByRole('button', { name: 'Stop recording' }).click();

  await page.getByLabel('Name').fill('Recorded offline');
  await pickRouteTags(page);
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page.getByRole('status').first()).toContainText(
    'Recorded offline is saved on this device',
  );

  await context.setOffline(false);
  await expect(page.getByText('route waiting')).toBeHidden();
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Your routes (1)' })).toBeVisible();
  // Publishing the Recording logged the Ride too, so it is in both lists.
  await expect(page.getByRole('heading', { name: 'My rides (1)' })).toBeVisible();
  await expect(page.getByText('Recorded offline')).toHaveCount(2);
});
