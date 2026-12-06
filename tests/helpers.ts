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
 *
 * Numer jest UNIQUE w bazie i mieści się w 1-99, a każde uruchomienie zostawia
 * po sobie zawodnika — po kilkudziesięciu przebiegach losowy numer potrafi się
 * zderzyć („Taki wpis już istnieje"). Dlatego przy kolizji próbujemy ponownie
 * z innym numerem, zamiast wywalać cały test.
 */
export async function dodajZawodnika(page: Page): Promise<string> {
  const timestamp = Date.now();
  const nazwisko = `Testowy${timestamp}`;

  for (let proba = 0; proba < 5; proba += 1) {
    const numer = String(Math.floor(Math.random() * 99) + 1);

    await page.goto('/zawodnicy/nowy');
    await page.fill('input[name="imie"]', TEST_ZAWODNIK.imie);
    await page.fill('input[name="nazwisko"]', nazwisko);
    await page.fill('input[name="rocznik"]', TEST_ZAWODNIK.rocznik);
    await page.fill('input[name="numer"]', numer);
    await page.click('button[type="submit"]');

    try {
      await page.waitForURL('/kadra', { timeout: 10000 });
      return nazwisko;
    } catch {
      const kolizja = await page
        .getByText('Taki wpis już istnieje')
        .first()
        .isVisible()
        .catch(() => false);

      if (!kolizja) {
        throw new Error(`Nie udało się dodać zawodnika (numer ${numer})`);
      }
    }
  }

  throw new Error('Brak wolnego numeru w zakresie 1-99 po 5 próbach');
}