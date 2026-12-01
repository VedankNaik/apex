import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J20: a member with no signal logs a ride with a Ride report. Both wait in the Outbox, then
// are sent, Ride first, once the connection returns.
test('a ride and its report logged offline appear once the member is back online', async ({
  page,
  context,
  member,
}) => {
  const report = `Landslide past the second hairpin, one lane open. (${member.name})`;

  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Log a ride' }).click();
  await page.getByRole('region', { name: 'Log a ride' }).getByLabel('Ride date').fill('2026-11-01');
  await page.getByLabel('Ride report (optional)').fill(report);
  await page.getByRole('button', { name: 'Save ride' }).click();

  await expect(page.getByRole('status')).toContainText('Ride for 1 Nov 2026 saved on this device.');
  await expect(page.getByRole('link', { name: '2 waiting' })).toBeVisible();

  await context.setOffline(false);

  await expect(page.getByText('2 waiting')).toBeHidden();

  // My rides lists the Ride, with its report.
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'My rides (1)' })).toBeVisible();
  await expect(page.getByText('1 Nov 2026')).toBeVisible();
  await expect(page.getByText(report)).toBeVisible();

  // The route lists the report under the member's name.
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('article', { name: `Ride report by ${member.name}` })).toContainText(
    report,
  );
});
