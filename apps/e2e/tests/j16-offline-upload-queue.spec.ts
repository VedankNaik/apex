import { expect, test } from '@e2e/fixtures';
import { GHAT_LOOP_GPX, pickRouteTags } from '@e2e/upload';

// J16: a member with no signal fills in the whole upload form, the route is kept
// on the device, and it publishes once they're back.
const UPLOAD_ROUTES = '**/api/v1/routes';

test.beforeEach(async ({ page, member }) => {
  void member;
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: 'Upload a route' })).toBeVisible();
});

/** Fills the form and submits it, the way a member would with no signal. */
async function submitOffline(page: import('@playwright/test').Page, name: string) {
  await page.getByLabel('GPX file').setInputFiles(GHAT_LOOP_GPX);
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Description').fill('Written up with no signal.');
  await pickRouteTags(page);

  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Upload route' }).click();
  await expect(page.getByRole('status')).toContainText(`${name} is saved on this device`);
}

test('a route submitted offline is kept, counted, and published when the connection returns', async ({
  page,
  context,
}) => {
  await submitOffline(page, 'Offline loop');
  await expect(page.getByRole('link', { name: '1 route waiting' })).toBeVisible();

  await context.setOffline(false);

  await expect(page.getByText('route waiting')).toBeHidden();
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Your routes (1)' })).toBeVisible();
  await expect(page.getByText('Offline loop')).toBeVisible();
});

test('a route queued with an expired session waits for a sign-in, then publishes', async ({
  page,
  context,
}) => {
  await submitOffline(page, 'Expired loop');
  const session = await context.cookies();
  await context.clearCookies();

  await context.setOffline(false);

  await expect(
    page.getByRole('link', { name: '1 route waiting · Sign in to publish' }),
  ).toBeVisible();

  // Signing in again brings the session back, and the app opens onto it.
  await context.addCookies(session);
  await page.goto('/upload');
  await expect(page.getByText('route waiting')).toBeHidden();

  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Your routes (1)' })).toBeVisible();
  await expect(page.getByText('Expired loop')).toBeVisible();
});

test('a route the API turns away stays with its reason until it is discarded', async ({
  page,
  context,
}) => {
  await page.route(UPLOAD_ROUTES, (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 422,
          json: { error: { code: 'UNPROCESSABLE_ENTITY', message: 'no track points' } },
        })
      : route.fallback(),
  );
  await submitOffline(page, 'Bad loop');

  await context.setOffline(false);
  await page.goto('/profile');

  const pending = page.getByRole('region', { name: 'Routes waiting to publish' });
  await expect(pending.getByText('Bad loop')).toBeVisible();
  await expect(pending.getByRole('alert')).toContainText(
    "The route couldn't be read from this file: no track points.",
  );
  await expect(page.getByRole('link', { name: '1 route waiting' })).toBeVisible();

  await pending.getByRole('button', { name: 'Discard' }).click();

  await expect(pending).toBeHidden();
  await expect(page.getByText('route waiting')).toBeHidden();
});

test('a sync cut off after the API saved the route does not publish it twice', async ({
  page,
  context,
}) => {
  // The API gets the whole upload and saves it, but the answer never arrives.
  let cutOff = true;
  await page.route(UPLOAD_ROUTES, async (route) => {
    if (route.request().method() !== 'POST' || !cutOff) return route.fallback();
    await route.fetch();
    cutOff = false;
    await route.abort('connectionreset');
  });
  await submitOffline(page, 'Cut off loop');

  await context.setOffline(false);
  await expect.poll(() => cutOff).toBe(false);
  // Nothing came back, so it is still queued.
  await expect(page.getByRole('link', { name: '1 route waiting' })).toBeVisible();

  // The next time the app opens, it sends the same upload again.
  await page.goto('/upload');
  await expect(page.getByText('route waiting')).toBeHidden();

  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Your routes (1)' })).toBeVisible();
});
