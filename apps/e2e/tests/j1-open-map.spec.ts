import { expect, test } from '@e2e/fixtures';

// J1: a rider opens the map and sees routes.
test('opening the map draws the routes', async ({ page }) => {
  const listing = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1/routes' && response.ok(),
  );

  await page.goto('/');

  await expect(page.locator('.leaflet-container')).toBeVisible();
  const { data } = (await (await listing).json()) as { data: unknown[] };
  // The 12 seed routes, plus anything the other journeys have published.
  expect(data.length).toBeGreaterThanOrEqual(12);

  await expect(page.getByText('Loading routes…')).toBeHidden();
  await expect(page.getByText('Could not load routes')).toBeHidden();
  // Routes are lines on a canvas, so the check is that something was drawn on it.
  await expect
    .poll(() =>
      page.locator('.leaflet-overlay-pane canvas').evaluate((canvas: HTMLCanvasElement) => {
        const { data: pixels } = canvas
          .getContext('2d')!
          .getImageData(0, 0, canvas.width, canvas.height);
        return pixels.some((value, index) => index % 4 === 3 && value !== 0);
      }),
    )
    .toBe(true);
});
