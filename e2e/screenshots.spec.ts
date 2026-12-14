import { expect, type Page, test } from '@playwright/test';

// Regenerates docs/screenshots in walkthrough order: `SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`.
test.skip(!process.env['SCREENSHOTS'], 'only when refreshing README images');
const dark = !!process.env['DARK'];
const dir = dark ? 'docs/screenshots/dark' : 'docs/screenshots';
test.use({ viewport: { width: 390, height: 780 }, colorScheme: dark ? 'dark' : 'light' });

let n = 0;
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(700); // let Ionic finish its page transition
  await page.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${name}.png` });
};

async function opsReport(page: Page, change: object) {
  const token = await page.request.post(
    'http://localhost:8080/realms/skypass/protocol/openid-connect/token',
    {
      form: {
        grant_type: 'client_credentials',
        client_id: 'skypass-ops',
        client_secret: 'skypass-ops-dev-secret',
      },
    },
  );
  const { access_token } = await token.json();
  const res = await page.request.post('http://localhost:3000/api/ops/flights/AUR%20204/status', {
    headers: { Authorization: `Bearer ${access_token}` },
    data: change,
  });
  expect(res.status()).toBe(202);
}

test('walkthrough screenshots', async ({ page, context }) => {
  await page.goto('/');
  await shot(page, 'sign-in');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Help us improve SkyPass' })).toBeVisible();
  await shot(page, 'analytics-consent');
  await page.getByRole('button', { name: 'No thanks' }).click();
  await shot(page, 'trips');

  await page.getByRole('link', { name: /AUR 118/ }).click();
  await shot(page, 'trip-detail');
  await context.setOffline(true);
  await page.locator('ion-select').click();
  await page.getByRole('radio', { name: 'Halal' }).click();
  await shot(page, 'offline-edit-chosen');
  await page.goBack();
  await expect(page.getByText(/waiting to sync/)).toBeVisible();
  await shot(page, 'trips-pending-sync');
  await context.setOffline(false);
  await expect(page.getByText(/waiting to sync/)).toBeHidden({ timeout: 30_000 });
  await shot(page, 'trips-synced');
  await page.getByRole('link', { name: /AUR 118/ }).click();

  await page.getByRole('link', { name: 'Boarding pass' }).click();
  await expect(page.getByRole('img', { name: /Boarding pass barcode/ })).toBeVisible();
  await shot(page, 'boarding-pass');
  await page.goBack();
  await page.goBack();

  await opsReport(page, { status: 'cancelled' });
  await expect(page.getByText(/AUR 204: Cancelled/)).toBeVisible({ timeout: 15_000 });
  await shot(page, 'live-cancellation-alert');

  await page.getByRole('link', { name: /AUR 204/ }).click();
  await shot(page, 'cancelled-trip-detail');
  await page.getByRole('link', { name: 'Get help with this flight' }).click();
  await expect(page.getByRole('button', { name: /Move me to/ }).first()).toBeVisible();
  await shot(page, 'assistant-options');
  await page
    .getByRole('button', { name: /Move me to/ })
    .first()
    .click();
  await shot(page, 'rebook-confirm');
  await page.getByRole('button', { name: 'Move me', exact: true }).click();
  await shot(page, 'rebooked');

  await page.goto('/'); // fresh load shows the signed-out state again for the account/Arabic pass
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('link', { name: /AUR 118/ })).toBeVisible();
  await page.getByRole('link', { name: 'Account' }).click();
  await shot(page, 'account');
  await page.getByRole('button', { name: 'Switch language to Arabic' }).first().click();
  await shot(page, 'account-arabic');
  await page.goBack();
  await shot(page, 'trips-arabic');
  await page.getByRole('link', { name: /AUR 118/ }).click();
  await shot(page, 'trip-detail-arabic');
  await page.getByRole('link', { name: 'بطاقة الصعود' }).click();
  await shot(page, 'boarding-pass-arabic');
});
