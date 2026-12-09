import { expect, test, type Page } from '@playwright/test';
import { TEST_USER } from './helpers';
import {
  najblizszyTermin,
  posprzatajDaneRodzica,
  przygotujDaneRodzica,
  type DaneRodzica,
} from './rodzic-dane';

/**
 * Ścieżka RODZICA — jedyna w aplikacji, w którą grają dwie role naraz.
 *
 * Po zmianie modelu nie ma już „zgłoszenie → akceptacja trenera”. Rodzic
 * deklaruje obecność albo nieobecność, a trener widzi wyłącznie licznik
 * i listę deklaracji. Ten test sprawdza całą tę ścieżkę:
 *   1. rodzic deklaruje nieobecność (choroba) jednym kliknięciem w panelu,
 *   2. na pulpicie trenera nie ma sekcji decyzji, a przy wydarzeniu widać
 *      „1 nieobecny”,
 *   3. lista obecności pokazuje deklarację z powodem i nie ma przycisków
 *      Akceptuj/Odrzuć,
 *   4. deklaracja rodzica zostaje bez zmian (nikt jej nie rozpatruje).
 */
test.describe('Rodzic: deklaracja obecności widoczna u trenera', () => {
  const miejsce = `Boisko deklaracji ${Date.now()}`;
  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica({ miejsce });
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  async function zaloguj(page: Page, email: string, haslo: string) {
    await page.context().clearCookies();
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', haslo);
    await page.click('button[type="submit"]');
  }

  test('deklaracja rodzica trafia do trenera, ale nie wymaga decyzji', async ({ page }) => {
    // Błędy JS po stronie przeglądarki lądują w logu testu — bez tego awaria
    // klienta wygląda jak „element nie istnieje”.
    page.on('pageerror', (blad) => console.log('PAGEERROR:', blad.message));
    test.setTimeout(150_000);

    // ── 1. Rodzic deklaruje nieobecność ─────────────────────────────────
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const karta = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(karta).toBeVisible({ timeout: 20000 });

    const grupa = karta.getByRole('group', { name: 'Obecność: Ala' });
    await grupa.getByRole('button', { name: 'Nieobecny', exact: true }).click();
    await grupa.getByRole('button', { name: 'Choroba' }).click();
    await expect(grupa.getByText('Nieobecność zgłoszona')).toBeVisible({ timeout: 30000 });

    // ── 2. Pulpit trenera: licznik zamiast sekcji decyzji ────────────────
    await zaloguj(page, TEST_USER.email, TEST_USER.password);
    await page.waitForURL(/dashboard/, { timeout: 20000 });

    // `?w=` ustawia tydzień fixture'a — bez tego licznik deklaracji nie
    // pojawia się, gdy trening wypada w kolejnym tygodniu (np. w niedzielę
    // wieczorem).
    await page.goto(`/dashboard?w=${najblizszyTermin().data}`);

    // Pigułka frekwencji siedzi w „Nadchodzących” — karta powitania nie
    // dubluje listy dzisiejszych wydarzeń (na telefonie lista dni startuje
    // od dzisiaj), więc deklaracje pokazuje wiersz najbliższego wydarzenia.
    // Od przeglądu UI to pigułka w trzech kolorach (zielony/obecny,
    // czerwony/nieobecny, szary/bez odpowiedzi) z samymi liczbami — dlatego
    // liczbę czytamy z jej nazwy dostępnej, a nie z tekstu w DOM.
    await expect(
      page.getByRole('img', { name: /Frekwencja:.*1 nieobecny/ }).first(),
    ).toBeVisible({ timeout: 20000 });

    // Stary flow zniknął z pulpitu razem z decyzjami.
    await expect(page.getByText('Zgłoszenia nieobecności')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Akceptuj' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Odrzuć' })).toHaveCount(0);

    // ── 3. Lista obecności: trener nie widzi deklaracji rodziców ────────
    // Rodzic może ją zmienić aż do godziny rozpoczęcia zajęć, więc trener
    // dostaje tylko własne odhaczanie — bez podglądu deklaracji.
    await page.goto(`/kalendarz/${dane.treningId}/obecnosc`);

    const sekcjaDeklaracji = page.locator('section[aria-label="Deklaracje obecności rodziców"]');
    await expect(sekcjaDeklaracji).toHaveCount(0);

    const wiersz = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wiersz).toBeVisible({ timeout: 20000 });
    await expect(wiersz).toContainText('Nieodnotowano');

    // ── 3b. Kadra oznacza zawodnika z podpiętym kontem rodzica ──────────
    // Bez tego trener musiał wchodzić w kartę każdego zawodnika, żeby
    // sprawdzić, kto ma już konto opiekuna.
    await page.goto('/kadra');
    const wierszKadry = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszKadry).toBeVisible({ timeout: 20000 });
    await expect(wierszKadry.locator('[data-opiekun]')).toBeVisible();

    // ── 4. Deklaracja rodzica zostaje bez zmian ─────────────────────────
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const kartaPo = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(kartaPo.getByText('Nieobecność zgłoszona')).toBeVisible({ timeout: 20000 });
    await expect(
      kartaPo.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
