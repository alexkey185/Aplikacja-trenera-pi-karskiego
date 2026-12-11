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
 * zgłasza obecność albo nieobecność, a trener widzi to jako status na liście
 * obecności i zawsze może go skorygować tapnięciem. Ten test sprawdza całą
 * tę ścieżkę:
 *   1. rodzic deklaruje nieobecność jednym kliknięciem (powód dobiera później
 *      albo wcale — jest opcjonalny; bez powodu trener widzi samo zgłoszenie),
 *   2. na pulpicie trenera nie ma sekcji decyzji, a przy wydarzeniu widać
 *      „1 nieobecny”,
 *   3. lista obecności pokazuje zgłoszenie jako zwykły status (bez plakietek
 *      „od rodzica” i bez przycisków Akceptuj/Odrzuć), a wybrany powód stoi
 *      przy statusie („Nieobecny · Choroba”) — trener wie, dlaczego dziecka
 *      nie ma,
 *   3a. tapnięcie trenera w drugi status zapisuje jego wpis — wiersz pokazuje
 *      decyzję trenera i po przeładowaniu; ostatni zapis wygrywa (powód znika,
 *      bo „obecny” nie ma powodu),
 *   3a1. rodzic widzi tę korektę u siebie (podświetlony status + „Trener
 *      zapisał: …”) — wcześniej zostawało mu własne zgłoszenie; razem ze
 *      statusem znika powód (panel powodów chowa się przy „obecny”),
 *   3a2. drugie tapnięcie w ten sam status cofa wpis trenera — wiersz wraca
 *      do zgłoszenia rodzica (pomyłka trenera jest odwracalna),
 *   4. zgłoszenie rodzica zostaje bez zmian (nikt go nie rozpatruje),
 *      a rodzic ma przycisk „Odśwież” na wypadek zmiany u trenera.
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
    test.setTimeout(180_000);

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

    // ── 3. Lista obecności: zgłoszenie jest już odhaczone ───────────────
    // Rodzic kliknął „Nieobecny”, więc trener nie odhacza tego drugi raz:
    // wiersz stoi jako „Nieobecny”. Bez plakietek — lista pokazuje tylko
    // ostatni zapis, a trener koryguje go tapnięciem.
    await page.goto(`/kalendarz/${dane.treningId}/obecnosc`);

    const sekcjaDeklaracji = page.locator('section[aria-label="Deklaracje obecności rodziców"]');
    await expect(sekcjaDeklaracji).toHaveCount(0);

    const wiersz = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wiersz).toBeVisible({ timeout: 20000 });
    await expect(wiersz).toContainText('Nieobecny');
    await expect(wiersz).not.toContainText('od rodzica');
    // Powód zgłoszony przez rodzica (grudzień 2026): trener musi wiedzieć,
    // dlaczego dziecka nie ma — wcześniej wiersz mówił samo „Nieobecny”.
    await expect(wiersz).toContainText('Choroba');
    await expect(
      wiersz.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');

    // ── 3a. Trener koryguje status na liście ────────────────────────────
    // Tapnięcie zapisuje wpis trenera (`obecnosc`), który jest nowszy niż
    // zgłoszenie rodzica, więc wiersz pokazuje decyzję trenera — także po
    // przeładowaniu (ostatni zapis wygrywa).
    await Promise.all([
      page.waitForResponse((odp) => odp.request().method() === 'POST', {
        timeout: 20000,
      }),
      wiersz.getByRole('button', { name: 'Obecny', exact: true }).click(),
    ]);
    await expect(wiersz).toContainText('Obecny');
    await expect(
      wiersz.getByRole('button', { name: 'Obecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    // Powód należy do zgłoszenia nieobecności — przy „obecny” nie ma czego
    // pokazywać (dziecko przyszło, trener poprawił zgłoszenie rodzica).
    await expect(wiersz).not.toContainText('Choroba');

    await page.reload();
    const wierszPoZapisie = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszPoZapisie).toBeVisible({ timeout: 20000 });
    // Serwerowy render po przeładowaniu też nie dokleja powodu do „obecny”.
    await expect(wierszPoZapisie).not.toContainText('Choroba');
    await expect(
      wierszPoZapisie.getByRole('button', { name: 'Obecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      wierszPoZapisie.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false');

    // ── 3a1. Rodzic widzi korektę trenera ───────────────────────────────
    // Zgłoszenie trenera (grudzień 2026): „jak trener zmieni, to u rodzica też
    // ma się zmienić”. Wcześniej u rodzica zostawało podświetlone jego własne
    // zgłoszenie („Nieobecny”), choć trener zapisał już „Obecny” — informacja
    // o cudzym zapisie była tylko szarym dopiskiem. Obie strony pokazują teraz
    // ostatni zapis.
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const kartaPoKorekcie = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(kartaPoKorekcie).toBeVisible({ timeout: 20000 });
    const grupaPoKorekcie = kartaPoKorekcie.getByRole('group', { name: 'Obecność: Ala' });
    await expect(
      grupaPoKorekcie.getByRole('button', { name: 'Obecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      grupaPoKorekcie.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false');
    await expect(grupaPoKorekcie.getByText('Trener zapisał: Obecny')).toBeVisible();
    // Własne zgłoszenie nie znika — rodzic musi wiedzieć, że jest starsze.
    await expect(grupaPoKorekcie.getByText('Twoje zgłoszenie: Nieobecny')).toBeVisible();
    // …ale powód znika razem z nieobecnością (zgłoszenie trenera, grudzień
    // 2026: „dziecko przyszło, trener zmienia na obecny, a u rodzica nadal
    // widać powód”). Wcześniej panel powodów zostawał z podświetlonym
    // „Choroba” obok zielonego „Obecny”.
    await expect(grupaPoKorekcie.getByText('Choroba')).toHaveCount(0);
    await expect(grupaPoKorekcie.getByText('Powód', { exact: true })).toHaveCount(0);
    await expect(grupaPoKorekcie.getByRole('button', { name: 'Wyczyść' })).toHaveCount(0);

    // Ta sama reguła w sekcji „Twoje deklaracje obecności” karty dziecka.
    await page.goto(`/rodzic/dziecko/${dane.zawodnikId}`);
    const sekcjaZgloszen = page
      .locator('section')
      .filter({ hasText: 'Twoje deklaracje obecności' });
    await expect(
      sekcjaZgloszen.getByText('Trener zapisał: Obecny · Twoje zgłoszenie: Nieobecny'),
    ).toBeVisible({ timeout: 20000 });

    // ── 3a2. Drugie tapnięcie w ten sam status cofa wpis trenera ─────────
    // Pomyłka musi być odwracalna: drugi tap w zaznaczony status kasuje wpis
    // trenera (DELETE `obecnosc`), a wiersz wraca do zgłoszenia rodzica —
    // nie do „Nieodnotowano”, bo zgłoszenie rodzica nadal istnieje.
    await zaloguj(page, TEST_USER.email, TEST_USER.password);
    await page.waitForURL(/dashboard/, { timeout: 20000 });
    await page.goto(`/kalendarz/${dane.treningId}/obecnosc`);

    const wierszDoCofniecia = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszDoCofniecia).toBeVisible({ timeout: 20000 });
    await expect(
      wierszDoCofniecia.getByRole('button', { name: 'Obecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await Promise.all([
      page.waitForResponse((odp) => odp.request().method() === 'POST', {
        timeout: 20000,
      }),
      wierszDoCofniecia.getByRole('button', { name: 'Obecny', exact: true }).click(),
    ]);
    await expect(
      wierszDoCofniecia.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    const wierszPoOdznaczeniu = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszPoOdznaczeniu).toBeVisible({ timeout: 20000 });
    await expect(wierszPoOdznaczeniu).toContainText('Nieobecny');
    // Wpis trenera cofnięty, więc wiersz wraca do zgłoszenia rodzica — razem
    // z powodem, który trener widział przed korektą.
    await expect(wierszPoOdznaczeniu).toContainText('Choroba');
    await expect(
      wierszPoOdznaczeniu.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(wierszPoOdznaczeniu).not.toContainText('od rodzica');

    // ── 3b. Kadra oznacza zawodnika z podpiętym kontem rodzica ──────────
    // Bez tego trener musiał wchodzić w kartę każdego zawodnika, żeby
    // sprawdzić, kto ma już konto opiekuna.
    await page.goto('/kadra');
    const wierszKadry = page.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(wierszKadry).toBeVisible({ timeout: 20000 });
    await expect(wierszKadry.locator('[data-opiekun]')).toBeVisible();

    // ── 4. Zgłoszenie rodzica zostaje bez zmian ─────────────────────────
    // Trener ma własny wpis (albo go cofnął), ale deklaracji rodzica nikt nie
    // rozpatruje ani nie kasuje — rodzic widzi swoje zgłoszenie i przycisk
    // „Odśwież”, gdyby trener coś zmienił w trakcie zajęć.
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const kartaPo = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(kartaPo.getByText('Nieobecność zgłoszona')).toBeVisible({ timeout: 20000 });
    // Cofnięty wpis trenera odsłania z powrotem zgłoszenie rodzica — powód
    // wraca razem z nim (wcześniej był widoczny nawet przy „Obecny” trenera).
    await expect(kartaPo.getByRole('button', { name: 'Choroba' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(kartaPo.getByText('Nieobecność zgłoszona · Choroba')).toBeVisible();
    await expect(
      kartaPo.getByRole('button', { name: 'Nieobecny', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Odśwież dane' }).first()).toBeVisible();
  });
});
