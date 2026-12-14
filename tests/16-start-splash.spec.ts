import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers';
import {
  posprzatajDaneRodzica,
  przygotujDaneRodzica,
  type DaneRodzica,
} from './rodzic-dane';

/**
 * Start PWA: manifest wskazuje `start_url: /dashboard`, a `/start` zostaje
 * statycznym fallbackiem (stare ikony, linki i cache Service Workera).
 *
 * Fallback nie ma komponentu klienckiego: przejście na Pulpit robi inline
 * skrypt zaraz po pierwszym malowaniu (patrz `app/start/page.tsx`). Testy
 * pilnują zachowania obu wejść — że użytkownik faktycznie ląduje na pulpicie,
 * bez sesji trafia na logowanie, a rodzic na swój panel.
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

  test('start_url /dashboard bez sesji przekierowuje czysto na logowanie', async ({ page }) => {
    const odpowiedz = await page.request.get('/dashboard', { maxRedirects: 0 });
    expect(odpowiedz.status()).toBe(307);
    expect(odpowiedz.headers()['location']).toContain('/auth/login');

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/login$/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Zaloguj się' })).toBeVisible();
  });
});

test.describe('Start PWA (/dashboard) z rolą rodzica', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica();
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  test('rodzic trafia na swój panel /rodzic', async ({ page }) => {
    test.setTimeout(120_000);

    await page.goto('/auth/login');
    await page.fill('input[type="email"]', dane.email);
    await page.fill('input[type="password"]', dane.haslo);
    await page.click('button[type="submit"]');
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    await page.goto('/dashboard');

    // Manifest startuje z /dashboard, ale layout (app) kieruje wyłącznie
    // rodzica na jego panel — zamiast pustego ekranu trenera.
    await expect(page).toHaveURL(/\/rodzic$/, { timeout: 15000 });
    await expect(
      page.getByRole('navigation', { name: 'Nawigacja rodzica (dolna)' }),
    ).toBeVisible({ timeout: 15000 });
  });
});
