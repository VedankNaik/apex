import { expect, test } from '@e2e/fixtures';

// J5: where the browser offers to install Apex, a button takes the rider there.
// Only Chromium makes the offer on its own; the test makes it, so every engine
// checks what the app does with it.
test('the install button shows when the browser offers, and asks to install', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Apex', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Install app' })).toBeHidden();

  await page.evaluate(() => {
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(offer, {
      prompt: () => {
        (window as unknown as { installPrompted: boolean }).installPrompted = true;
        return Promise.resolve();
      },
    });
    window.dispatchEvent(offer);
  });

  const install = page.getByRole('button', { name: 'Install app' });
  await expect(install).toBeVisible();

  await install.click();

  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { installPrompted?: boolean }).installPrompted),
    )
    .toBe(true);
  // An offer prompts only once.
  await expect(install).toBeHidden();
});
