import { expect, test } from '@e2e/fixtures';

const TAMHINI = 'Tamhini Ghat — Pune to Mangaon';
const MALSHEJ = 'Malshej Ghat — Murbad to Otur';

/** A day's totals line, "190.5 km · 1311 m climb"; the day's header has the first. */
const TOTALS = /km · \d+ m climb$/;

// J26: a member plans a two-day trip from route pages and sees each day's totals.
test('a member plans a trip from route pages and splits it into two days', async ({
  page,
  member: _member,
}) => {
  // The seeded routes near Pune, to find their pages.
  const listed = await page.request.get('/api/v1/routes?near=73.8567,18.5204&radiusKm=100');
  const { data } = (await listed.json()) as { data: { id: string; name: string }[] };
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
  // Seeded: Tamhini Ghat is 103.2 km with 443 m of climb, Malshej Ghat 87.3 km with 868 m.
  await expect(day1.getByText(TOTALS).first()).toHaveText('190.5 km · 1311 m climb');

  await day1.getByRole('button', { name: `Start a new day at ${MALSHEJ}` }).click();

  const day2 = page.getByRole('region', { name: 'Day 2' });
  await expect(day2.getByRole('link', { name: MALSHEJ })).toBeVisible();
  await expect(day1.getByRole('link', { name: MALSHEJ })).toBeHidden();
  await expect(day1.getByText(TOTALS).first()).toHaveText('103.2 km · 443 m climb');
  await expect(day2.getByText(TOTALS).first()).toHaveText('87.3 km · 868 m climb');
  await expect(day2.getByRole('link', { name: 'Open in Google Maps' })).toBeVisible();

  // The plan is saved: it is there again after a reload.
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Day 2' }).getByRole('link', { name: MALSHEJ }),
  ).toBeVisible();
});
