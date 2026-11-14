import { expect, type Page } from '@playwright/test';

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
