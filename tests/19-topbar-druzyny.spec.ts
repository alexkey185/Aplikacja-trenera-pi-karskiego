import { test, expect } from '@playwright/test';
import { login, waitForPage } from './helpers';

/**
 * Regresja: „Zarządzaj drużynami” w przełączniku drużyny (`TopBar`) musi
 * nawigować do `/druzyny` po dotknięciu na telefonie i po kliknięciu na
 * desktopie. Menu renderuje się w portalu (`document.body`), więc zewnętrzny
 * handler zamykający nie może odmontować go przed wykonaniem nawigacji.
 *
 * Mobilny Pulpit (`< md`) nie ma już górnego paska — jego herb stoi obok
 * powitania, a grafik obejmuje wszystkie drużyny. Przełącznik zostaje na
 * mobilnych podstronach drużyny (`/kadra`) oraz na desktopowym Pulpicie.
 */
const URZADZENIA = [
  { nazwa: 'telefon 360×740', width: 360, height: 740, sciezka: '/kadra' },
  { nazwa: 'iPhone 390×844', width: 390, height: 844, sciezka: '/kadra' },
  { nazwa: 'desktop 1440×900', width: 1440, height: 900, sciezka: '/dashboard' },
] as const;

for (const urzadzenie of URZADZENIA) {
  test.describe(`TopBar — Zarządzaj drużynami (${urzadzenie.nazwa})`, () => {
    test.use({ viewport: { width: urzadzenie.width, height: urzadzenie.height } });

    test.beforeEach(async ({ page }) => {
      await login(page);
    });

    test('otwiera menu i przechodzi na /druzyny', async ({ page }) => {
      test.setTimeout(120_000);

      await page.goto(urzadzenie.sciezka);
      await waitForPage(page);

      const przelacznik = page.getByTestId('topbar-druzyna');
      await expect(przelacznik).toBeVisible();
      await przelacznik.click();

      const menu = page.getByTestId('topbar-menu');
      await expect(menu).toBeVisible();

      const link = menu.getByRole('link', { name: 'Zarządzaj drużynami' });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', '/druzyny');

      await link.click();
      await page.waitForURL(/\/druzyny$/, { timeout: 30_000 });
      await expect(page).toHaveURL(/\/druzyny$/);
    });
  });
}

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

test.describe('Mobilny Pulpit — bez górnego paska z wyborem drużyny (390×844)', () => {
  test.use({ userAgent: MOBILE_UA, hasTouch: true, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('na /dashboard pasek znika, a na /kadra nadal jest widoczny', async ({ page }) => {
    await page.goto('/dashboard');
    await waitForPage(page);

    await expect(page.getByTestId('topbar-druzyna')).toBeHidden();
    await expect(page.locator('section[aria-label="Powitanie"]')).toBeVisible();

    await page.goto('/kadra');
    await waitForPage(page);

    await expect(page.getByTestId('topbar-druzyna')).toBeVisible();
  });
});
