import { expect, test } from '@e2e/fixtures';

// J7: the upload page is for signed-in contributors.
test('an anonymous rider is sent to sign in, then back to upload', async ({ page }) => {
  // The API's answer is read, not followed: its redirect would take the browser to the real Google.
  let redirect: { status: number; location: string | undefined } | undefined;
  let returnTo: string | null = null;
  await page.route('**/api/v1/auth/google?*', async (route) => {
    returnTo = new URL(route.request().url()).searchParams.get('returnTo');
    const response = await route.fetch({ maxRedirects: 0 });
    redirect = { status: response.status(), location: response.headers()['location'] };
    await route.fulfill({ contentType: 'text/html', body: '<title>Signing in</title>' });
  });

  await page.goto('/upload');

  // Sent to the API's sign-in, which remembers where to come back to and hands on to Google.
  await expect.poll(() => redirect).toBeDefined();
  expect(returnTo).toBe('/upload');
  expect(redirect?.status).toBe(302);
  expect(new URL(redirect!.location!).origin).toBe('https://accounts.google.com');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeHidden();
});

test('a signed-in member opens the upload page', async ({ page, member }) => {
  await page.goto('/upload');

  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();
  await expect(page).toHaveURL(/\/upload$/);
  await expect(page.getByRole('link', { name: new RegExp(member.name) })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeHidden();
});
