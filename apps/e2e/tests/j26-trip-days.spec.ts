import { expect, test } from '@e2e/fixtures';

const TAMHINI = 'Tamhini Ghat — Pune to Mangaon';
const MALSHEJ = 'Malshej Ghat — Murbad to Otur';

interface ListedRoute {
  id: string;
  name: string;
  distanceKm: number;
  elevationGainM: number;
}

// J26: a member plans a two-day trip from route pages and sees each day's totals.
test('a member plans a trip from route pages and splits it into two days', async ({
  page,
  member: _member,
}) => {
  // The seeded routes near Pune, to open their pages and read the numbers each day adds up.
  const listed = await page.request.get('/api/v1/routes?near=73.8567,18.5204&radiusKm=100');
  const { data } = (await listed.json()) as { data: ListedRoute[] };
  const tamhini = data.find((route) => route.name === TAMHINI)!;
  const malshej = data.find((route) => route.name === MALSHEJ)!;

  await page.goto('/trips');
  await page.getByLabel('New trip').fill('Konkan weekend');
  await page.getByRole('button', { name: 'Start trip' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Konkan weekend' })).toBeVisible();
  await expect(page.getByText(/^No routes yet/)).toBeVisible();

  for (const route of [tamhini, malshej]) {
    await page.goto(`/routes/${route.id}`);
    await page.getByRole('button', { name: 'Add to trip' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Added to the last day of' }),
    ).toHaveText('Added to the last day of Konkan weekend.');
  }

  await page.getByRole('link', { name: 'Konkan weekend' }).click();
  const day1 = page.getByRole('region', { name: 'Day 1' });
  await expect(day1.getByRole('link', { name: TAMHINI })).toBeVisible();
  await expect(day1.getByRole('link', { name: MALSHEJ })).toBeVisible();
  await expect(day1.getByText(/km · \d+ m climb$/).first()).toHaveText(
    `${(tamhini.distanceKm + malshej.distanceKm).toFixed(1)} km · ${tamhini.elevationGainM + malshej.elevationGainM} m climb`,
  );

  await day1.getByRole('button', { name: `Start a new day at ${MALSHEJ}` }).click();

  const day2 = page.getByRole('region', { name: 'Day 2' });
  await expect(day2.getByRole('link', { name: MALSHEJ })).toBeVisible();
  await expect(day1.getByRole('link', { name: MALSHEJ })).toBeHidden();
  await expect(day1.getByText(/km · \d+ m climb$/).first()).toHaveText(
    `${tamhini.distanceKm.toFixed(1)} km · ${tamhini.elevationGainM} m climb`,
  );
  await expect(day2.getByText(/km · \d+ m climb$/).first()).toHaveText(
    `${malshej.distanceKm.toFixed(1)} km · ${malshej.elevationGainM} m climb`,
  );
  await expect(day2.getByRole('link', { name: 'Open in Google Maps' })).toBeVisible();

  // The plan is saved: it is there again after a reload.
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Day 2' }).getByRole('link', { name: MALSHEJ }),
  ).toBeVisible();
});
