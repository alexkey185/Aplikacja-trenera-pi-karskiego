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
 *   1. rodzic deklaruje nieobecność jednym kliknięciem (powód dobiera później
 *      albo wcale — jest opcjonalny; bez powodu trener widzi samo zgłoszenie),
 *   2. na pulpicie trenera nie ma sekcji decyzji, a przy wydarzeniu widać
 *      „1 nieobecny”,
 *   3. lista obecności pokazuje deklarację **jako status z plakietką
 *      „od rodzica”** (rodzic już odpowiedział, trener tylko potwierdza)
 *      i nie ma przycisków Akceptuj/Odrzuć,
 *   3a. tapnięcie trenera w ten sam status zapisuje jego wpis, zdejmuje
 *      plakietkę „od rodzica” i zostawia „od trenera” (ostatni zapis wygrywa;
 *      świeżo zapisany wpis nie ginie w cudzym zgłoszeniu),
 *   3a2. drugie tapnięcie w ten sam status cofa wpis trenera — wiersz wraca
 *      do deklaracji rodzica (pomyłka trenera jest odwracalna),
 *   3a3. trener może USUNĄĆ samo zgłoszenie rodzica (przycisk „usuń” przy
 *      plakietce) — pomyłka rodzica nie blokuje już wiersza na zawsze;
 *      wiersz wraca do „Nieodnotowano”, a rodzic widzi brak odpowiedzi,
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

    // ── 3. Lista obecności: deklaracja jest już odhaczona ───────────────
    // Rodzic kliknął „Nieobecny”, więc trener nie odhacza tego drugi raz:
    // wiersz stoi jako „Nieobecny” z plakietką „od rodzica · Choroba”.
    // Tapnięcie trenera zamienia plakietkę na jego własny wpis w `obecnosc`.
    await page.goto(`/kalendarz/${dane.treningId}/obecnosc`);

    const sekcjaDeklaracji = page.locator('section[aria-label="Deklaracje obecności rodziców"]');
    await expect(sekcjaDeklaracji).toHaveCount(0);

    const wiersz = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wiersz).toBeVisible({ timeout: 20000 });
    await expect(wiersz).toContainText('Nieobecny');
    await expect(wiersz).toContainText('od rodzica');
    await expect(wiersz).toContainText('Choroba');
    await expect(
      wiersz.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');

    // ── 3a. Tapnięcie trenera zamienia deklarację w jego wpis ───────────
    // Tapnięcie w ten sam status nie może być „nic nie rób”: trener
    // potwierdza zgłoszenie, więc wpis musi trafić do `obecnosc`, a plakietka
    // „od rodzica” zniknąć i nie wrócić po odświeżeniu. Zamiast niej staje
    // plakietka „od trenera” — na liście obowiązuje ostatni zapis, a trener
    // właśnie zapisał jako ostatni.
    await Promise.all([
      page.waitForResponse((odp) => odp.request().method() === 'POST', {
        timeout: 20000,
      }),
      wiersz.getByRole('button', { name: 'Nieobecny', exact: true }).click(),
    ]);
    await expect(wiersz).not.toContainText('od rodzica');
    await expect(wiersz).toContainText('od trenera');

    await page.reload();
    const wierszPoZapisie = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszPoZapisie).toBeVisible({ timeout: 20000 });
    await expect(wierszPoZapisie).toContainText('Nieobecny');
    await expect(wierszPoZapisie).not.toContainText('od rodzica');
    // Po reloadzie decyduje `obecnosc.updated_at`: wpis trenera jest nowszy niż
    // deklaracja rodzica, więc wiersz zostaje jego.
    await expect(wierszPoZapisie).toContainText('od trenera');

    // ── 3a2. Drugie tapnięcie w ten sam status cofa wpis trenera ─────────
    // Pomyłka musi być odwracalna: drugi tap w zaznaczony status kasuje wpis
    // trenera (DELETE `obecnosc`), a wiersz wraca do deklaracji rodzica —
    // nie do „Nieodnotowano”, bo zgłoszenie rodzica nadal istnieje.
    await Promise.all([
      page.waitForResponse((odp) => odp.request().method() === 'POST', {
        timeout: 20000,
      }),
      wierszPoZapisie.getByRole('button', { name: 'Nieobecny', exact: true }).click(),
    ]);
    await expect(wierszPoZapisie).not.toContainText('od trenera');
    await expect(wierszPoZapisie).toContainText('od rodzica');

    await page.reload();
    const wierszPoOdznaczeniu = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszPoOdznaczeniu).toBeVisible({ timeout: 20000 });
    await expect(wierszPoOdznaczeniu).toContainText('od rodzica');
    await expect(wierszPoOdznaczeniu).toContainText('Choroba');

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

    // ── 5. Trener zdejmuje zgłoszenie rodzica (pomyłka) ─────────────────
    // Wcześniej nie było czym tego zrobić: tap w status kasował tylko wpis
    // trenera, więc po każdym cofnięciu zgłoszenie rodzica wracało na wierzch.
    // Teraz przy plakietce stoi „usuń”, które kasuje SAMĄ deklarację.
    await zaloguj(page, TEST_USER.email, TEST_USER.password);
    await page.waitForURL(/dashboard/, { timeout: 20000 });
    await page.goto(`/kalendarz/${dane.treningId}/obecnosc`);

    const wierszDoUsuniecia = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszDoUsuniecia).toBeVisible({ timeout: 20000 });
    await expect(wierszDoUsuniecia).toContainText('od rodzica');

    await Promise.all([
      page.waitForResponse((odp) => odp.request().method() === 'POST', {
        timeout: 20000,
      }),
      wierszDoUsuniecia
        .getByRole('button', { name: `Usuń zgłoszenie rodzica (Ala ${dane.nazwisko})` })
        .click(),
    ]);
    await expect(wierszDoUsuniecia).not.toContainText('od rodzica');
    await expect(wierszDoUsuniecia).not.toContainText('Choroba');
    await expect(
      wierszDoUsuniecia.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false');

    await page.reload();
    const wierszPoUsunieciu = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszPoUsunieciu).toBeVisible({ timeout: 20000 });
    await expect(wierszPoUsunieciu).not.toContainText('od rodzica');

    // Rodzic widzi teraz brak odpowiedzi i może zgłosić obecność od nowa.
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const kartaPoUsunieciu = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(kartaPoUsunieciu).toBeVisible({ timeout: 20000 });
    await expect(kartaPoUsunieciu.getByText('Nieobecność zgłoszona')).toHaveCount(0);
    await expect(
      kartaPoUsunieciu.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false');
  });
});
