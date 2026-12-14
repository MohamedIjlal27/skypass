import { expect, test } from '@playwright/test';

// Regenerates docs/screenshots: `SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`.
test.skip(!process.env['SCREENSHOTS'], 'only when refreshing README images');
test.use({ viewport: { width: 390, height: 780 } });

test('README screenshots', async ({ page }) => {
  const shot = (name: string) => page.screenshot({ path: `docs/screenshots/${name}.png` });
  await page.goto('/');
  await shot('sign-in');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByRole('link', { name: /AUR 118/ })).toBeVisible();
  await page.waitForTimeout(600);
  await shot('trips');
  await page.getByRole('link', { name: /AUR 118/ }).click();
  await page.getByRole('link', { name: 'Boarding pass' }).click();
  await expect(page.getByRole('img', { name: /Boarding pass barcode/ })).toBeVisible();
  await page.waitForTimeout(600);
  await shot('boarding-pass');
  await page.goBack();
  await page.goBack();
  await page.getByRole('link', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Switch language to Arabic' }).click();
  await page.goBack();
  await page.waitForTimeout(800);
  await shot('trips-arabic');
});
