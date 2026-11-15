import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J13: a member rates a route and reviews it, edits the review, and deletes it.
test('a member writes, edits and deletes a review, which anyone can read', async ({
  page,
  context,
  member,
}) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: AGUMBE.name })).toBeVisible();
  const summary = page.locator('header');
  await expect(summary.getByText('No ratings yet')).toBeVisible();

  // A rating is required; the button waits for stars.
  const reviews = page.locator('section').filter({
    has: page.getByRole('heading', { level: 2, name: 'Reviews' }),
  });
  await expect(reviews.getByRole('button', { name: 'Post review' })).toBeDisabled();

  // Write: the detail page now shows the average and count.
  await reviews.getByRole('radio', { name: '4 stars' }).click();
  await reviews.getByLabel('Review (optional)').fill('Smooth tarmac and wet, green bends.');
  await reviews.getByRole('button', { name: 'Post review' }).click();
  await expect(reviews.getByRole('heading', { name: 'Your review' })).toBeVisible();
  await expect(summary.getByText('4.0 (1)')).toBeVisible();

  // Anyone can read it without signing in.
  const cookies = await context.cookies();
  await context.clearCookies();
  await page.reload();
  await expect(page.getByText('Smooth tarmac and wet, green bends.')).toBeVisible();
  await expect(page.getByText(member.name, { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to review this route' })).toBeVisible();
  await context.addCookies(cookies);
  await page.reload();

  // Edit: the same review changes, rather than a second one being added.
  await expect(reviews.getByRole('heading', { name: 'Your review' })).toBeVisible();
  await reviews.getByRole('radio', { name: '2 stars' }).click();
  await reviews.getByRole('button', { name: 'Update review' }).click();
  await expect(summary.getByText('2.0 (1)')).toBeVisible();

  // Delete: the route is unrated again and the form starts empty.
  await reviews.getByRole('button', { name: 'Delete review' }).click();
  await expect(summary.getByText('No ratings yet')).toBeVisible();
  await expect(reviews.getByRole('heading', { name: 'Rate this route' })).toBeVisible();
  await expect(reviews.getByText('No reviews yet.')).toBeVisible();
});

test('the route card shows its rating', async ({ page, member }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: member.name })).toBeVisible();
  await tapRouteAt(page, AGUMBE.mapUrl);

  await expect(page.getByRole('link', { name: AGUMBE.name })).toBeVisible();
  await expect(page.getByText('No ratings yet')).toBeVisible();
});
