import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers';

/**
 * Splash PWA (`/start`, manifest `start_url`).
 *
 * Ten ekran nie ma już komponentu klienckiego: przejście na Pulpit robi inline
 * skrypt zaraz po pierwszym malowaniu (patrz `app/start/page.tsx`). Test pilnuje
 * samego zachowania — że użytkownik faktycznie ląduje na pulpicie i że brama
 * logowania nadal działa, gdy sesji nie ma.
 */

test.describe('Splash PWA (/start)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('zalogowany trener trafia na Pulpit', async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', TEST_USER.email);
    await page.fill('input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/dashboard/, { timeout: 15000 });

    await page.goto('/start');

    // Adres zmienia się bez klikania — splash sam przechodzi dalej.
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    // I faktycznie renderuje się aplikacja (dolna nawigacja trenera).
    await expect(
      page.getByRole('navigation', { name: 'Nawigacja (dolna)' }),
    ).toBeVisible({ timeout: 15000 });
  });
});

test.describe('Splash PWA (/start) bez sesji', () => {
  // Czysty kontekst — jak pierwsze uruchomienie aplikacji po instalacji.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('prowadzi do ekranu logowania', async ({ page }) => {
    await page.goto('/start');

    // Middleware odrzuca /dashboard, więc splash nie może zostawić użytkownika
    // na napisie „Talent” bez wyjścia.
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
  });
});
