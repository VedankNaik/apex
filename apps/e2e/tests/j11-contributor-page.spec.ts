import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J11: a rider follows a route's contributor to their page and back to one of their routes.
test("a rider opens a route's contributor page and their routes", async ({ page }) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();

  // The seed contributor's page is an ordinary one.
  await page.getByRole('main').getByRole('link', { name: 'Apex', exact: true }).click();
  await expect(page).toHaveURL(/\/contributors\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Apex' })).toBeVisible();
  await expect(page.getByText(/^\d+ routes$/)).toBeVisible();

  // Their routes are listed, and each opens its detail page. Email is never shown.
  await expect(page.getByText('@')).toBeHidden();
  await page.getByRole('link', { name: new RegExp(AGUMBE.name) }).click();
  await expect(page).toHaveURL(/\/routes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();
});

test('a contributor with no routes shows an empty list', async ({ page, member }) => {
  await page.goto(`/contributors/${member.id}`);

  await expect(page.getByRole('heading', { level: 1, name: member.name })).toBeVisible();
  await expect(page.getByText('0 routes')).toBeVisible();
  await expect(page.getByText(`${member.name} has no routes yet.`)).toBeVisible();
});

test('an unknown contributor is a not-found page', async ({ page }) => {
  await page.goto('/contributors/00000000-0000-4000-8000-000000000000');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Contributor not found' }),
  ).toBeVisible();
});
