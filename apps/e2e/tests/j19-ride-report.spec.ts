import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J19: a member logs a ride with a Ride report, reads it on the route marked current, sees the
// "latest report" badge on the route's card, then edits it from My rides.
test('a member posts a ride report, sees it on the route and the badge on its card', async ({
  page,
  member,
}) => {
  const report = `Fresh tarmac past the viewpoint, wet in the shade. (${member.name})`;

  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();

  // Log a ride today, with a report.
  await page.getByRole('button', { name: 'Log a ride' }).click();
  await page.getByLabel('Ride report (optional)').fill(report);
  await expect(page.getByText(`${report.length}/500`)).toBeVisible();
  await page.getByRole('button', { name: 'Save ride' }).click();
  await expect(page.getByRole('status')).toContainText('Ride logged for');

  // The route lists it, current, with the author and its age.
  const posted = page.getByRole('article', { name: `Ride report by ${member.name}` });
  await expect(posted).toContainText(report);
  await expect(posted).toContainText('today');
  await expect(posted.getByText('Current')).toBeVisible();
  await expect(page.locator('header').getByText('Latest report: today')).toBeVisible();

  // The map's card shows the badge.
  await tapRouteAt(page, AGUMBE.mapUrl);
  await expect(page.getByText('Latest report: today')).toBeVisible();

  // The author edits it from My rides, and the route shows the new text.
  await page.goto('/profile');
  await page.getByRole('button', { name: `Edit ride report for ${AGUMBE.name}` }).click();
  const edited = `Landslide cleared, one lane open. (${member.name})`;
  await page.getByLabel('Ride report', { exact: true }).fill(edited);
  await page.getByRole('button', { name: 'Save report' }).click();
  await expect(page.getByText(edited)).toBeVisible();

  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(posted).toContainText(edited);

  // Deleting the Ride takes its report with it.
  await page.goto('/profile');
  await page.getByRole('button', { name: `Delete ride of ${AGUMBE.name}` }).click();
  await expect(page.getByText("You haven't logged any rides yet.", { exact: false })).toBeVisible();
  await page.goto('/');
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { name: 'Ride reports' })).toBeVisible();
  await expect(posted).toBeHidden();
});
