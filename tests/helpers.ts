import { Page } from '@playwright/test';

export const TEST_USER = {
  email: 'test@test.pl',
  password: 'Testowe123!',
};

export const TEST_ZAWODNIK = {
  imie: 'Jan',
  nazwisko: 'Testowy',
  rocznik: '2020',
  numer: '99',
};

/**
 * Loguje użytkownika testowego i czeka na dashboard.
 * Rzuca błąd jeśli logowanie się nie udało.
 */
export async function login(page: Page) {
  await page.goto('/auth/login');
  await page.fill('input[type="email"]', TEST_USER.email);
  await page.fill('input[type="password"]', TEST_USER.password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/dashboard/, { timeout: 15000 });
}

/**
 * Czeka aż strona się "ustabilizuje" (networkidle).
 */
export async function waitForPage(page: Page) {
  await page.waitForLoadState('networkidle');
}

/**
 * Dodaje unikalnego zawodnika przez UI i czeka na powrót do /kadra.
 * Dzięki unikalnym danym testy nie kolidują z UNIQUE (numer) przy kolejnych
 * uruchomieniach. Zwraca nazwisko, żeby test mógł znaleźć zawodnika na liście.
 */
export async function dodajZawodnika(page: Page): Promise<string> {
  const timestamp = Date.now();
  const nazwisko = `Testowy${timestamp}`;
  const numer = String((timestamp % 98) + 1); // 1-99, unikalny per run

  await page.goto('/zawodnicy/nowy');
  await page.fill('input[name="imie"]', TEST_ZAWODNIK.imie);
  await page.fill('input[name="nazwisko"]', nazwisko);
  await page.fill('input[name="rocznik"]', TEST_ZAWODNIK.rocznik);
  await page.fill('input[name="numer"]', numer);
  await page.click('button[type="submit"]');
  await page.waitForURL('/kadra', { timeout: 15000 });

  return nazwisko;
}