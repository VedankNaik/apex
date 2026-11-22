import { expect, type Locator, type Page } from '@playwright/test';

/** The route line colour (`ROUTE_COLOR` in `apps/web`) as RGB. */
const ROUTE_RGB = [0x25, 0x63, 0xeb];

/** A route's line is drawn on a single-route map (the detail page, the upload preview). */
export async function expectRouteDrawn(page: Page): Promise<void> {
  await expect(
    page.locator('.leaflet-overlay-pane path.leaflet-interactive').first(),
  ).toHaveAttribute('d', /M\d/);
}

/** Routes are drawn on the main map's canvas: some of its pixels are in the route colour. */
export async function expectRoutesOnMap(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page
        .locator('.leaflet-overlay-pane canvas')
        .evaluate((canvas: HTMLCanvasElement, rgb: number[]) => {
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          for (let i = 0; i < data.length; i += 4) {
            if (
              data[i + 3] === 255 &&
              rgb.every((value, c) => Math.abs(data[i + c] - value) <= 8)
            ) {
              return true;
            }
          }
          return false;
        }, ROUTE_RGB),
    )
    .toBe(true);
}

/** The seeded Agumbe Ghat route, and a map view centred on one of its vertices. */
export const AGUMBE = {
  name: 'Agumbe Ghat — Hebri to Thirthahalli',
  mapUrl: '/?lat=13.458867&lon=74.996655&zoom=13',
};

/** Opens the map at `mapUrl` and taps its middle, which lands on the route drawn there. */
export async function tapRouteAt(page: Page, mapUrl: string): Promise<void> {
  await page.goto(mapUrl);
  await expect(page.getByText('Loading routes…')).toBeHidden();
  // Fetched routes reach the canvas a moment after loading ends; a tap before then hits nothing.
  await expectRoutesOnMap(page);
  await page.locator('.leaflet-container').click();
}

/** The filters: always on screen on a desktop, in a drawer on a phone. */
export async function openFilters(page: Page): Promise<Locator> {
  // Below Tailwind's `md` breakpoint (768px) the sidebar gives way to the drawer.
  if (page.viewportSize()!.width >= 768) return page.locator('aside');
  await page.getByRole('button', { name: /^Filters/ }).click();
  return page.getByRole('dialog');
}
