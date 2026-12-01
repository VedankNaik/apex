import { expect, signInNewMember, signOut, test } from '@e2e/fixtures';

const TAMHINI = 'Tamhini Ghat — Pune to Mangaon';
const MALSHEJ = 'Malshej Ghat — Murbad to Otur';

// J27: a member shares a trip, a friend opens it signed out, then signs in and copies it.
test('a member shares a trip by link and another member copies it', async ({
  page,
  context,
  member,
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

  // Share, turn the link off, and share again: the second link is a new one.
  await page.goto(`/trips/${trip.id}`);
  await page.getByRole('button', { name: 'Share trip' }).click();
  const shareLink = page.getByLabel('Share link');
  const turnedOff = await shareLink.inputValue();
  expect(turnedOff).toMatch(/\/shared-trips\/[A-Za-z0-9_-]{32}$/);
  await page.getByRole('button', { name: 'Turn off link' }).click();
  await expect(shareLink).toBeHidden();
  await page.getByRole('button', { name: 'Share trip' }).click();
  const link = await shareLink.inputValue();
  expect(link).toMatch(/\/shared-trips\/[A-Za-z0-9_-]{32}$/);
  expect(link).not.toBe(turnedOff);

  // Signed out, the old link says it was turned off; the new one shows the plan, read-only.
  await signOut(context);
  await page.goto(turnedOff);
  await expect(
    page.getByRole('heading', { name: 'This share link no longer works' }),
  ).toBeVisible();

  await page.goto(link);
  await expect(page.getByRole('heading', { level: 1, name: 'Konkan weekend' })).toBeVisible();
  await expect(page.getByText(`Planned by ${member.name}`)).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Day 1' }).getByRole('link', { name: TAMHINI }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Day 2' }).getByRole('link', { name: MALSHEJ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: `Remove ${MALSHEJ} from the trip` })).toHaveCount(
    0,
  );
  await expect(page.getByText('@e2e.invalid')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Sign in to copy this trip' })).toBeVisible();

  // Another member copies it into a Trip of their own, which they can change.
  await signInNewMember(context);
  await page.reload();
  await page.getByRole('button', { name: 'Copy to my trips' }).click();
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
  expect(page.url()).not.toContain(trip.id);
  await expect(page.getByRole('heading', { level: 1, name: 'Konkan weekend' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Day 2' }).getByRole('link', { name: MALSHEJ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rename' })).toBeVisible();

  await page.goto('/trips');
  await expect(page.getByRole('link', { name: 'Konkan weekend' })).toBeVisible();
});
