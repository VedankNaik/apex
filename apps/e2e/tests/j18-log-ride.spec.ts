import { expect, test } from '@e2e/fixtures';
import { AGUMBE, expectRouteDrawn, tapRouteAt } from '@e2e/map';
import type { Locator } from '@playwright/test';

/** Any ridden-count label: "Not ridden yet", "Ridden once", "Ridden 3 times". */
const RIDDEN_LABEL = /^(Not ridden yet|Ridden once|Ridden \d+ times)$/;

/** The count a ridden-count label shows. */
async function riddenCount(label: Locator): Promise<number> {
  const text = (await label.textContent()) ?? '';
  if (text === 'Ridden once') return 1;
  return Number(/Ridden (\d+) times/.exec(text)?.[1] ?? 0);
}

function riddenText(count: number): string {
  if (count === 0) return 'Not ridden yet';
  if (count === 1) return 'Ridden once';
  return `Ridden ${count} times`;
}

/** The browser's own calendar day, as a date input holds it. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// J18: a member logs a ride, sees the route's count go up, finds the ride in My rides and deletes it.
test('a member logs a ride, sees it in My rides and sees the count go up', async ({
  page,
  member,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  // Other journeys and browser projects share the database, so the count is read, not assumed.
  const cardLabel = page.getByText(RIDDEN_LABEL);
  await expect(cardLabel).toBeVisible();
  const before = await riddenCount(cardLabel);

  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();
  const summary = page.locator('header');
  await expect(summary.getByText(riddenText(before))).toBeVisible();

  // Log: the date defaults to today; the member picks an earlier day.
  await page.getByRole('button', { name: 'Log a ride' }).click();
  // The weather section has a "Ride date" too; this is the ride log's.
  const date = page.getByRole('region', { name: 'Log a ride' }).getByLabel('Ride date');
  await expect(date).toHaveValue(localToday());
  await date.fill('2026-11-01');
  await page.getByRole('button', { name: 'Save ride' }).click();
  await expect(page.getByRole('status')).toHaveText('Ride logged for 1 Nov 2026. See my rides');
  await expect(summary.getByText(riddenText(before + 1))).toBeVisible();

  // The map's card counts it too.
  await tapRouteAt(page, AGUMBE.mapUrl);
  await expect(page.getByText(riddenText(before + 1))).toBeVisible();

  // My rides lists it with a map of the routes ridden.
  await page.goto('/profile');
  const myRides = page.locator('section').filter({
    has: page.getByRole('heading', { level: 2, name: /^My rides/ }),
  });
  await expect(myRides.getByRole('heading', { name: 'My rides (1)' })).toBeVisible();
  await expect(myRides.getByRole('link', { name: AGUMBE.name })).toBeVisible();
  await expect(myRides.getByText('1 Nov 2026')).toBeVisible();
  await expectRouteDrawn(page);

  // Deleted, it leaves the log.
  await myRides
    .getByRole('button', { name: `Delete ride of ${AGUMBE.name} on 1 Nov 2026` })
    .click();
  await expect(
    myRides.getByText("You haven't logged any rides yet.", { exact: false }),
  ).toBeVisible();
});

test('an anonymous rider who wants to log a ride is sent to sign in', async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();

  const link = page.getByRole('link', { name: 'Sign in to log a ride' });
  await expect(link).toHaveAttribute('href', /\/api\/v1\/auth\/google\?returnTo=/);
});
