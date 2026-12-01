import { expect, test } from '@e2e/fixtures';

const TAMHINI = 'Tamhini Ghat — Pune to Mangaon';
const MALSHEJ = 'Malshej Ghat — Murbad to Otur';

/** `days` from today in UTC, as the forecast range counts them: `YYYY-MM-DD`. */
const daysFromToday = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** A day's date as its heading shows it, "Sat 5 Dec". */
const shown = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** The fake forecasts every point as a warm, dry day. */
const WARM_DRY = 'Start21–33 °C20% rain · 0 mmWind up to 14 km/h';

// J28: a member dates a two-day trip and sees each day's weather, until a day is too far ahead.
test('a member sets a start date and sees each day dated with its weather', async ({
  page,
  member: _member,
}) => {
  // The seeded routes near Pune, planned over two days through the API: J26 journeys the planning.
  const listed = await page.request.get('/api/v1/routes?near=73.8567,18.5204&radiusKm=100');
  const { data } = (await listed.json()) as { data: { id: string; name: string }[] };
  const tamhini = data.find((route) => route.name === TAMHINI)!;
  const malshej = data.find((route) => route.name === MALSHEJ)!;
  const created = await page.request.post('/api/v1/trips', { data: { name: 'Konkan weekend' } });
  const trip = ((await created.json()) as { data: { id: string } }).data;
  await page.request.put(`/api/v1/trips/${trip.id}/days`, {
    data: { days: [[tamhini.id], [malshej.id]] },
  });

  await page.goto(`/trips/${trip.id}`);
  const day1 = page.getByRole('region', { name: 'Day 1' });
  const day2 = page.getByRole('region', { name: 'Day 2' });
  await expect(day1.getByRole('link', { name: TAMHINI })).toBeVisible();
  // Undated, a day shows no weather.
  await expect(page.getByRole('list', { name: /^Forecast along/ })).toHaveCount(0);

  // Starting today: day 1 is today and day 2 tomorrow, each with its route's forecast.
  const today = daysFromToday(0);
  await page.getByLabel('Start date').fill(today);
  await page.getByRole('button', { name: 'Save date' }).click();
  await expect(day1.getByText(shown(today), { exact: true })).toBeVisible();
  await expect(day2.getByText(shown(daysFromToday(1)), { exact: true })).toBeVisible();
  for (const [day, name] of [
    [day1, TAMHINI],
    [day2, MALSHEJ],
  ] as const) {
    const forecast = day
      .getByRole('list', { name: `Forecast along ${name}` })
      .getByRole('listitem');
    await expect(forecast).toHaveCount(3);
    await expect(forecast.first()).toHaveText(WARM_DRY);
  }

  // Starting on the forecast's last day, day 2 is beyond it and says so instead.
  const lastForecastDay = daysFromToday(15);
  await page.getByLabel('Start date').fill(lastForecastDay);
  await page.getByRole('button', { name: 'Save date' }).click();
  await expect(day1.getByText(shown(lastForecastDay), { exact: true })).toBeVisible();
  await expect(
    day1.getByRole('list', { name: `Forecast along ${TAMHINI}` }).getByRole('listitem'),
  ).toHaveCount(3);
  await expect(day2.getByText(shown(daysFromToday(16)), { exact: true })).toBeVisible();
  await expect(
    day2.getByText(/^No forecast yet: forecasts cover the next 16 days only\./),
  ).toBeVisible();
  await expect(day2.getByRole('list', { name: /^Forecast along/ })).toHaveCount(0);

  // The date is saved: it is there again after a reload.
  await page.reload();
  await expect(page.getByLabel('Start date')).toHaveValue(lastForecastDay);
});
