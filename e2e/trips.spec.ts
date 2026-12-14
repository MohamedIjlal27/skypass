import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('link', { name: /AUR 204/ })).toBeVisible();
}

test('a traveller signs in and sees their trips', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('link', { name: /AUR 204/ })).toBeVisible();
});

test('a preference edited offline is queued, then synced on reconnect', async ({
  page,
  context,
}) => {
  await signIn(page);
  await page.getByRole('link', { name: /AUR 118/ }).click();
  await context.setOffline(true);
  await page.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Halal' }).click();
  await context.setOffline(false);
  await expect(page.getByText(/waiting to sync/)).toBeHidden({ timeout: 30_000 });
});

test('the boarding pass shows a scannable code', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: /AUR 118/ }).click();
  await page.getByRole('link', { name: 'Boarding pass' }).click();
  await expect(page.getByRole('img', { name: /Boarding pass barcode/ })).toBeVisible();
});

for (const language of ['English', 'Arabic'] as const) {
  test(`trips screen has no WCAG A/AA violations (${language})`, async ({ page }) => {
    await signIn(page);
    if (language === 'Arabic') {
      await page.getByRole('link', { name: 'Account' }).click();
      await page.getByRole('button', { name: 'Switch language to Arabic' }).click();
      await page.goBack();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    }
    // Ionic fades pages in; contrast measured mid-transition is meaningless.
    await page.waitForTimeout(600);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
