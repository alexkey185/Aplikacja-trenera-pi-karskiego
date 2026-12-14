import { test, expect } from '@playwright/test';
import { login, waitForPage } from './helpers';

/**
 * Regresja: „Zarządzaj drużynami” w przełączniku drużyny (`TopBar`) musi
 * nawigować do `/druzyny` po dotknięciu na telefonie i po kliknięciu na
 * desktopie. Menu renderuje się w portalu (`document.body`), więc zewnętrzny
 * handler zamykający nie może odmontować go przed wykonaniem nawigacji.
 */
const URZADZENIA = [
  { nazwa: 'telefon 360×740', width: 360, height: 740 },
  { nazwa: 'iPhone 390×844', width: 390, height: 844 },
  { nazwa: 'desktop 1440×900', width: 1440, height: 900 },
] as const;

for (const urzadzenie of URZADZENIA) {
  test.describe(`TopBar — Zarządzaj drużynami (${urzadzenie.nazwa})`, () => {
    test.use({ viewport: { width: urzadzenie.width, height: urzadzenie.height } });

    test.beforeEach(async ({ page }) => {
      await login(page);
    });

    test('otwiera menu i przechodzi na /druzyny', async ({ page }) => {
      test.setTimeout(120_000);

      await page.goto('/dashboard');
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
