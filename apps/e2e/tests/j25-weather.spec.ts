import { expect, test } from '@e2e/fixtures';
import { AGUMBE, tapRouteAt } from '@e2e/map';

// J25: a rider checks the forecast along a route, and is warned off a monsoon ride.
test('a rider sees the forecast for a date, and a monsoon warning on a monsoon-tagged route', async ({
  page,
}) => {
  await tapRouteAt(page, AGUMBE.mapUrl);
  await page.getByRole('link', { name: AGUMBE.name }).click();

  // Opens on today, which the fake forecasts as a warm, dry day all along the route.
  const forecast = page
    .getByRole('list', { name: 'Forecast along the route' })
    .getByRole('listitem');
  await expect(forecast).toHaveText([
    'Start21–33 °C20% rain · 0 mmWind up to 14 km/h',
    'Middle21–33 °C20% rain · 0 mmWind up to 14 km/h',
    'End21–33 °C20% rain · 0 mmWind up to 14 km/h',
  ]);
  await expect(page.getByText('Weather data by Open-Meteo.com')).toBeVisible();

  // Picking a day three days on fetches its forecast.
  const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const forecastFor = page.waitForResponse((response) =>
    response.url().includes(`/weather?date=${soon}`),
  );
  await page.getByLabel('Ride date').fill(soon);
  expect((await forecastFor).status()).toBe(200);
  await expect(forecast).toHaveCount(3);
  await expect(forecast.first()).toHaveText('Start21–33 °C20% rain · 0 mmWind up to 14 km/h');

  // Agumbe Ghat is tagged "Avoid monsoon"; a July ride is too far ahead to forecast.
  const july = `${new Date().getFullYear() + 1}-07-15`;
  await page.getByLabel('Ride date').fill(july);
  await expect(
    page.getByText(/^Monsoon warning: this route is tagged "Avoid monsoon"/),
  ).toBeVisible();
  await expect(page.getByText(/^Forecasts cover the next 16 days only\./)).toBeVisible();
  await expect(forecast).toHaveCount(0);
});
