import { test, expect, type Locator } from '@playwright/test';
import { login, ustawSafeAreaDolna, waitForPage } from './helpers';

test.describe('Widok mobilny (Responsywność)', () => {
  // Ustawiamy rozmiar ekranu na typowy telefon (iPhone 12/13)
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Na telefonie działa dolna nawigacja, a sidebar jest ukryty', async ({ page }) => {
    await page.goto('/dashboard');

    // Sidebar (Desktop) powinien być ukryty
    const sidebar = page.locator('aside');
    await expect(sidebar).not.toBeVisible();

    // BottomNav (Mobile) powinien być widoczny
    const bottomNav = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    await expect(bottomNav).toBeVisible();

    // Sprawdźmy, czy możemy nawigować z dolnego paska. Pełna nazwa pozycji
    // siedzi w `aria-label`, a sekcja danych nazywa się teraz „Dane”.
    await bottomNav.getByRole('link', { name: 'Kadra' }).click();
    await page.waitForURL('/kadra');

    await bottomNav.getByRole('link', { name: 'Dane' }).click();
    await page.waitForURL('/statystyki');
  });

  test('Kalendarz: podsumowanie miesiąca w osobnym wierszu między belką a siatką', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    const naglowek = page.locator('section[aria-label="Wybór miesiąca"]');
    await expect(naglowek).toBeVisible();

    // Belka miesiąca to jeden wiersz (strzałki + miesiąc + „…”). Pilnujemy
    // wysokości, żeby nie wrócił pasek dwunastu kafelków (~96 px).
    const wysokoscNaglowka = (await naglowek.boundingBox())?.height ?? 0;
    expect(wysokoscNaglowka).toBeLessThan(64);

    // Pigułka podsumowania zniknęła z belki; stary pasek nad dniami też nie wrócił.
    await expect(naglowek.getByRole('button', { name: /Podsumowanie miesiąca/ })).toHaveCount(0);
    await expect(page.locator('section[aria-label="Podsumowanie miesiąca"]')).toHaveCount(0);

    // Nazwa miesiąca i rok w jednej linii — rok nie spada do drugiej linii.
    const czesciTytulu = naglowek
      .locator('button[aria-expanded][aria-label^="Wybór"]')
      .locator('span');
    await expect(czesciTytulu).toHaveCount(2);
    const [miesiacBox, rokBox] = await Promise.all([
      czesciTytulu.nth(0).boundingBox(),
      czesciTytulu.nth(1).boundingBox(),
    ]);
    expect(Math.abs((miesiacBox?.y ?? 0) - (rokBox?.y ?? 0))).toBeLessThanOrEqual(2);
    expect(rokBox?.x ?? 0).toBeGreaterThan(miesiacBox?.x ?? 0);

    // Osobny, pełnoszerokościowy wiersz podsumowania leży między belką miesiąca
    // a kartą kalendarza i startuje zwinięty (panel dnia widoczny od razu).
    const pasekPodsumowania = page.getByTestId('pasek-podsumowania');
    await expect(pasekPodsumowania).toBeVisible();
    await expect(pasekPodsumowania).toHaveAttribute('aria-expanded', 'false');
    await expect(pasekPodsumowania).toContainText(/\d+ (wydarzenie|wydarzenia|wydarzeń)/);
    await expect(page.locator('#podsumowanie-miesiaca')).toHaveCount(0);

    const ramkaBelki = await naglowek.boundingBox();
    const ramkaPaska = await pasekPodsumowania.boundingBox();
    const kartaKalendarza = await page.locator('section[aria-label="Kalendarz miesiąca"]').boundingBox();
    // Nagłówki dni są w DOM pisane „Pn” — wersaliki robi dopiero CSS.
    const goraSiatki = (await page.getByText(/^pn$/i).first().boundingBox())?.y ?? 0;

    expect(ramkaPaska?.y ?? 0).toBeGreaterThanOrEqual(
      (ramkaBelki?.y ?? 0) + (ramkaBelki?.height ?? 0) - 1,
    );
    expect(ramkaPaska?.y ?? 0).toBeLessThan(goraSiatki);

    // Wiersz rozciąga się na całą szerokość karty kalendarza.
    expect(Math.abs((ramkaPaska?.x ?? 0) - (kartaKalendarza?.x ?? 0))).toBeLessThanOrEqual(1);
    expect(
      Math.abs(
        (ramkaPaska?.x ?? 0) +
          (ramkaPaska?.width ?? 0) -
          ((kartaKalendarza?.x ?? 0) + (kartaKalendarza?.width ?? 0)),
      ),
    ).toBeLessThanOrEqual(1);

    // Kliknięcie rozwija panel z czterema kategoriami pod wierszem, nad siatką.
    await pasekPodsumowania.click();
    await expect(pasekPodsumowania).toHaveAttribute('aria-expanded', 'true');

    const panel = page.locator('#podsumowanie-miesiaca');
    await expect(panel).toBeVisible();
    for (const kategoria of ['Treningi', 'Mecze', 'Sparingi', 'Turnieje']) {
      await expect(panel.getByText(kategoria, { exact: true })).toBeVisible();
    }
    await expect(panel.locator(':scope > div')).toHaveCount(4);

    const ramkaPanelu = await panel.boundingBox();
    const goraPaska = (await pasekPodsumowania.boundingBox())?.y ?? 0;
    const goraSiatkiPoRozwinieciu =
      (await page.getByText(/^pn$/i).first().boundingBox())?.y ?? 0;
    expect(ramkaPanelu?.y ?? 0).toBeGreaterThan(goraPaska);
    expect((ramkaPanelu?.y ?? 0) + (ramkaPanelu?.height ?? 0)).toBeLessThanOrEqual(
      goraSiatkiPoRozwinieciu,
    );

    // Drugie kliknięcie zwija panel.
    await pasekPodsumowania.click();
    await expect(pasekPodsumowania).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#podsumowanie-miesiaca')).toHaveCount(0);

    // Nic nie wystaje poza ekran.
    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);

    // Wybór miesiąca działa na wąskim ekranie i mieści się w szerokości.
    await page
      .locator('section[aria-label="Wybór miesiąca"] button[aria-expanded][aria-label^="Wybór"]')
      .click();
    const kafelki = page.locator('section[aria-label="Wybór miesiąca"] button[aria-pressed]');
    await expect(kafelki).toHaveCount(12);

    const ostatni = await kafelki.last().boundingBox();
    expect((ostatni?.x ?? 0) + (ostatni?.width ?? 0)).toBeLessThanOrEqual(390);
  });
});

/**
 * Rejestracja z zaproszenia musi się mieścić na wąskim telefonie: karta ma
 * pełną szerokość z marginesem 16 px, „Kontynuuj z Google” nie łamie się na
 * dwie linie, a pola mają 16 px, żeby Safari na iOS nie przybliżał strony przy
 * fokusie. Ten test nie loguje się — sprawdza publiczny ekran `/auth/sign-up`.
 */
test.describe('Rejestracja na wąskim telefonie (360 px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('karta używa pełnej szerokości, Google mieści się w jednej linii', async ({ page }) => {
    const token = 'a'.repeat(64);
    await page.goto(
      `/auth/sign-up?next=${encodeURIComponent(`/zaproszenia/${token}`)}&email=rodzic%40example.com&rola=rodzic`,
    );

    const karta = page.getByTestId('auth-karta');
    await expect(karta).toBeVisible();

    const pole = await karta.boundingBox();
    expect(pole).not.toBeNull();
    // `px-4` w layoucie oznacza 16 px z każdej strony — bez podwójnego paddingu.
    expect(Math.abs((pole?.x ?? 0) - 16)).toBeLessThanOrEqual(2);
    expect(pole?.width ?? 0).toBeGreaterThanOrEqual(360 - 32 - 2);

    // Branding nad kartą i pigułka kontekstu zamiast dwóch luźnych akapitów.
    await expect(page.locator('svg[role="img"][aria-label^="Talent"]')).toBeVisible();
    await expect(page.getByText('Zaproszenie do drużyny', { exact: true })).toBeVisible();

    const google = page.getByRole('button', { name: 'Kontynuuj z Google' });
    await expect(google).toBeVisible();
    const przyciete = await google.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(przyciete).toBe(false);

    // E-mail z zaproszenia jest tylko do odczytu i ma czytelne odcięcie.
    const email = page.locator('#signup-email');
    await expect(email).toHaveAttribute('readonly', '');

    // iOS nie przybliża strony przy fokusie tylko przy font-size >= 16 px.
    const rozmiary = await page
      .locator('#signup-name, #signup-email, #signup-password')
      .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
    expect(rozmiary.every((px) => px >= 16)).toBe(true);

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });
});

test.describe('Wąski telefon (360 px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Dolna nawigacja mieści kompaktowe etykiety bez wielokropka', async ({ page }) => {
    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    await expect(dolna).toBeVisible();

    // Pływająca kapsuła: 12 px marginesu z każdej strony (`mx-3`), pełne
    // zaokrąglenie, 62 px wysokości i pozycja przy samej dolnej krawędzi
    // (bez safe-area).
    const widok = await page.evaluate(() => ({
      szerokosc: document.documentElement.clientWidth,
      wysokosc: window.innerHeight,
    }));
    const ramkaNawigacji = await dolna.boundingBox();
    expect(ramkaNawigacji?.x ?? 0).toBeGreaterThanOrEqual(11);
    expect(ramkaNawigacji?.x ?? 0).toBeLessThanOrEqual(13);
    expect(
      Math.abs((ramkaNawigacji?.width ?? 0) - (widok.szerokosc - 24)),
    ).toBeLessThanOrEqual(1);
    const odstepPaskaOdDolu =
      widok.wysokosc - ((ramkaNawigacji?.y ?? 0) + (ramkaNawigacji?.height ?? 0));
    expect(odstepPaskaOdDolu).toBeGreaterThanOrEqual(0);
    expect(odstepPaskaOdDolu).toBeLessThanOrEqual(1);
    expect(Math.round(ramkaNawigacji?.height ?? 0)).toBe(62);
    const promien = parseFloat(
      await dolna.evaluate((el) => getComputedStyle(el).borderRadius),
    );
    expect(promien).toBeGreaterThanOrEqual((ramkaNawigacji?.height ?? 0) / 2 - 1);

    // Cztery zakładki to linki, piąta pozycja to przycisk „Więcej” otwierający
    // arkusz z Sezonem, Drużynami i Ustawieniami (a dla kierownika także
    // z Klubem — konto testowe jest właścicielem „Drużyny Testowej”).
    const etykiety = dolna.locator('ul a span, ul button span');
    await expect(etykiety).toHaveText([
      'Pulpit',
      'Kadra',
      'Plan',
      'Dane',
      'Więcej',
    ]);

    // Skrót jest tylko wizualny. Czytnik ekranu i test `getByRole` dostają
    // pełną nazwę, więc skracanie nie łamie dostępności.
    const nazwy = await dolna
      .locator('ul a, ul button')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    expect(nazwy).toEqual([
      'Pulpit',
      'Kadra',
      'Kalendarz',
      'Dane',
      'Więcej',
    ]);

    // `truncate` ucina dopiero wtedy, gdy treść jest szersza niż pudełko.
    // Przy 360 px żadna nazwa nie może się w to załapać.
    const przyciete = await etykiety.evaluateAll((els) =>
      els
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => (el.textContent ?? '').trim()),
    );
    expect(przyciete).toEqual([]);

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });

  test('Przycisk „Więcej” otwiera arkusz z Sezonem, Drużynami, Klubem i Ustawieniami', async ({
    page,
  }) => {
    test.setTimeout(90_000);

    await page.goto('/dashboard');
    await waitForPage(page);

    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    const wiecej = dolna.getByRole('button', { name: 'Więcej' });
    await expect(wiecej).toBeVisible();
    await expect(wiecej).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(wiecej).toHaveAttribute('aria-controls', 'mobile-more-sheet');
    await expect(wiecej).toHaveAttribute('aria-expanded', 'false');
    // Na Pulpicie żadna pozycja arkusza nie jest aktywna.
    await expect(wiecej).not.toHaveAttribute('aria-current', 'page');

    await wiecej.click();

    const arkusz = page.getByRole('dialog', { name: 'Więcej' });
    await expect(arkusz).toBeVisible();
    await expect(wiecej).toHaveAttribute('aria-expanded', 'true');

    // Sezon, Drużyny, Klub (konto testowe jest właścicielem drużyny, więc ma
    // rolę `admin` — `pozycjeArkuszaWiecej(pokazKlub)`) i Ustawienia — w tej
    // kolejności i z tymi samymi trasami co w pasku bocznym desktopu.
    const pozycje = arkusz.getByRole('link');
    await expect(pozycje).toHaveText(['Sezon', 'Drużyny', 'Klub', 'Ustawienia']);
    expect(
      await pozycje.evaluateAll((els) => els.map((el) => el.getAttribute('href'))),
    ).toEqual(['/sezon', '/druzyny', '/klub', '/ustawienia']);

    // Arkusz stoi NAD szklaną kapsułą (nie na samej krawędzi ekranu), więc
    // ostatnia pozycja („Ustawienia”) jest w całości widoczna i klikalna, a
    // kapsuła zostaje widoczna pod nim.
    const ramkaArkusza = await arkusz.boundingBox();
    const ramkaKapsuly = await dolna.boundingBox();
    const widok = await page.evaluate(() => window.innerHeight);
    expect((ramkaArkusza?.y ?? 0) + (ramkaArkusza?.height ?? 0)).toBeLessThanOrEqual(
      (ramkaKapsuly?.y ?? 0) - 8,
    );
    expect(ramkaArkusza?.y ?? 0).toBeGreaterThan(0);
    for (const pozycja of await pozycje.all()) {
      const ramka = await pozycja.boundingBox();
      expect(ramka?.height ?? 0).toBeGreaterThanOrEqual(48);
      expect((ramka?.y ?? 0) + (ramka?.height ?? 0)).toBeLessThanOrEqual(widok);
    }
    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);

    // Zamknięcie „×” wraca do Pulpitu bez zmiany trasy.
    await arkusz.getByRole('button', { name: 'Zamknij menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
    await expect(wiecej).toHaveAttribute('aria-expanded', 'false');

    // Tapnięcie pozycji przenosi na trasę i zamyka arkusz sam (zmiana ścieżki).
    // Konto bez drużyny jest przekierowywane z `/sezon` na `/druzyny/nowa`.
    await wiecej.click();
    await expect(arkusz).toBeVisible();
    await arkusz.getByRole('link', { name: 'Sezon' }).click();
    await page.waitForURL(/\/(sezon|druzyny\/nowa)$/);
    await waitForPage(page);
    await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
    await expect(dolna.getByRole('button', { name: 'Więcej' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('Karta zawodnika: akcje w górnym pasku, zwarte karty, nazwisko bez łamania', async ({ page }) => {
    // Pierwsze wejście na trasę w trybie dev kompiluje ją na żądanie — 30 s
    // domyślnego limitu potrafi nie wystarczyć na zimnym serwerze.
    test.setTimeout(90_000);

    await page.goto('/kadra');
    await waitForPage(page);

    // Karta należy do stanu konta testowego — nie tworzymy nowego zawodnika,
    // bo formularz dodawania ma własne testy (02-kadra, 10-import-csv).
    const pierwszy = page.locator('li[data-search] a[href^="/zawodnicy/"]').first();
    if ((await pierwszy.count()) === 0) {
      test.skip(true, 'Kadra testowa jest pusta — brak karty do sprawdzenia');
    }
    await pierwszy.click();
    await page.waitForURL(/\/zawodnicy\/\d+$/);

    const karta = page.getByTestId('karta-zawodnika');
    // Najpierw karta — `loading.tsx` wisi do końca zapytań serwerowych.
    await expect(karta).toBeVisible({ timeout: 60_000 });

    const pasek = page.getByTestId('pasek-karty-zawodnika');
    await expect(pasek).toBeVisible();

    // Edytuj / Usuń są w pasku (nie w karcie) i mają pełne 44×44 px.
    const powrot = pasek.getByRole('link', { name: 'Wróć do listy kadry' });
    const edytuj = pasek.getByRole('link', { name: 'Edytuj zawodnika' });
    const usun = pasek.getByRole('button', { name: 'Usuń zawodnika' });

    for (const cel of [powrot, edytuj, usun]) {
      await expect(cel).toBeVisible();
      const pole = await cel.evaluate((el) => {
        const ramka = el.getBoundingClientRect();
        return { szerokosc: ramka.width, wysokosc: ramka.height };
      });
      expect(pole.szerokosc).toBeGreaterThanOrEqual(44);
      expect(pole.wysokosc).toBeGreaterThanOrEqual(44);
    }

    // Stary wiersz akcji zniknął z karty tożsamości.
    await expect(karta.locator('[aria-label="Edytuj zawodnika"]')).toHaveCount(0);
    await expect(karta.locator('[aria-label="Usuń zawodnika"]')).toHaveCount(0);

    // Padding mobilny: 16 px zamiast 20–24 px.
    const paddingKarty = await karta.evaluate((el) =>
      parseFloat(getComputedStyle(el).paddingLeft),
    );
    expect(paddingKarty).toBeLessThanOrEqual(16);

    const frekwencja = page.getByTestId('karta-frekwencji');
    await expect(frekwencja).toBeVisible();
    const paddingFrekwencji = await frekwencja.evaluate((el) =>
      parseFloat(getComputedStyle(el).paddingLeft),
    );
    expect(paddingFrekwencji).toBeLessThanOrEqual(16);

    // Nazwisko łamie się między wyrazami — bez `break-all`/`break-words`.
    const imieNazwisko = karta.locator('h2').first();
    await expect(imieNazwisko).toBeVisible();
    const typografia = await imieNazwisko.evaluate((el) => {
      const styl = getComputedStyle(el);
      return {
        rozmiar: parseFloat(styl.fontSize),
        zawijanie: styl.overflowWrap,
        dzielenie: styl.wordBreak,
      };
    });
    expect(typografia.rozmiar).toBeGreaterThanOrEqual(20);
    expect(typografia.zawijanie).toBe('normal');
    expect(typografia.dzielenie).toBe('normal');

    // Pigułki pozycji i rocznika stoją w jednym wierszu (ta sama linia).
    const pigulki = karta.locator('h2 + div > span');
    if ((await pigulki.count()) >= 2) {
      const pierwsza = await pigulki.nth(0).boundingBox();
      const druga = await pigulki.nth(1).boundingBox();
      expect(Math.abs((pierwsza?.y ?? 0) - (druga?.y ?? 0))).toBeLessThanOrEqual(2);
    }

    // Potwierdzenie usuwania nadal działa i nie kasuje zawodnika po anulowaniu.
    await usun.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Usunąć zawodnika?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Anuluj' }).click();
    await expect(dialog).toBeHidden();
    await expect(karta).toBeVisible();

    // Przy 360 px pasek nie wypycha strony w poziomie.
    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });

  test('Statystyki: nazwy miesięcy leżą pod obszarem wykresu', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    const wykres = page.getByTestId('statystyki-wykres');
    const osX = page.getByTestId('statystyki-miesiace');
    await expect(wykres).toBeVisible();
    await expect(osX).toBeVisible();

    const ramka = await wykres.boundingBox();
    expect(ramka).not.toBeNull();
    const dolnaKrawedz = (ramka?.y ?? 0) + (ramka?.height ?? 0);

    // Domyślny tryb okresu to kwartał kalendarzowy — 3 słupki miesięcy
    // (6 słupków wraca w trybie 30 dni / Miesiąc).
    const miesiace = osX.locator('div');
    await expect(miesiace).toHaveCount(3);

    // W starym układzie etykiety były `absolute bottom-0` w kolumnie słupka,
    // więc wchodziły w obszar rysowania, a słupki malowały się na nazwach.
    for (const etykieta of await miesiace.all()) {
      const pole = await etykieta.boundingBox();
      expect(pole).not.toBeNull();
      expect(pole?.y ?? -1).toBeGreaterThanOrEqual(dolnaKrawedz);
    }

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });

  test('Lista drużyn: bez zdublowanej karty, FAB prowadzi do /druzyny/nowa', async ({ page }) => {
    await page.goto('/druzyny');
    await waitForPage(page);

    // Karta „+ Dodaj kolejną drużynę” dublowała FAB i zabierała miejsce na
    // liście — po jej usunięciu dodawanie musi zostać w jednym miejscu.
    await expect(page.getByText('Dodaj kolejną drużynę')).toHaveCount(0);

    const fab = page.getByRole('link', { name: 'Dodaj nową drużynę' });
    await expect(fab).toBeVisible();
    await expect(fab).toHaveAttribute('href', '/druzyny/nowa');

    // Nowy FAB sięga 128 px od dołu ekranu — `pb-32` (128 px) listy musi dać
    // zapas nad przyciskiem, inaczej zasłania „Ustaw jako aktywną” i ołówek
    // ostatniej drużyny.
    const lista = page.getByTestId('lista-druzyn');
    if ((await lista.count()) > 0) {
      const odstep = await lista.evaluate((el) =>
        parseFloat(getComputedStyle(el).paddingBottom),
      );
      expect(odstep).toBeGreaterThanOrEqual(96);
    }
  });

  test('Formularz wydarzenia: pełna data i strzałka mieszczą się w polu przy 360 px', async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // Pełna data w układzie 2 kolumn (`DATA *` obok `GODZINA *`) — wcześniej
    // chevron wychodził poza prawą ramkę kontrolki, a rok bywał ucinany.
    await page.goto('/kalendarz/nowy?data=2030-12-14');
    await waitForPage(page);

    const poleDaty = page.locator('label:has(svg.lucide-calendar)').first();
    await expect(poleDaty).toBeVisible();

    const ramka = poleDaty.locator('.field-frame');
    const przycisk = ramka.locator('button');
    const data = przycisk.locator('span').first();
    const strzalka = przycisk.locator('svg').first();

    const ramkaBox = await ramka.boundingBox();
    const strzalkaBox = await strzalka.boundingBox();
    expect(ramkaBox).not.toBeNull();
    expect(strzalkaBox).not.toBeNull();

    // Strzałka w całości wewnątrz obramowania pola.
    expect((strzalkaBox?.x ?? 0) + (strzalkaBox?.width ?? 0)).toBeLessThanOrEqual(
      (ramkaBox?.x ?? 0) + (ramkaBox?.width ?? 0) - 1,
    );
    expect(strzalkaBox?.x ?? 0).toBeGreaterThanOrEqual(ramkaBox?.x ?? 0);

    // Data z rokiem mieści się bez ucinania.
    await expect(data).toHaveText('14.12.2030');
    expect(await data.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    // 16 px na telefonie — Safari na iOS nie przybliża strony przy fokusie.
    const rozmiar = await data.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(rozmiar).toBeGreaterThanOrEqual(16);

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });
});

test.describe('Lista drużyn na desktopie', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('FAB dodawania drużyny jest widoczny także obok sidebara', async ({ page }) => {
    await page.goto('/druzyny');
    await waitForPage(page);

    const fab = page.getByRole('link', { name: 'Dodaj nową drużynę' });
    await expect(fab).toBeVisible();
    await expect(fab).toHaveAttribute('href', '/druzyny/nowa');

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);
  });
});

test.describe('Pasek boczny na desktopie', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('na dole paska bocznego jest karta użytkownika z rolą w aktywnej drużynie', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await waitForPage(page);

    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();

    const karta = sidebar.getByRole('link', { name: /^Profil:/ });
    await expect(karta).toBeVisible();
    await expect(karta).toHaveAttribute('href', '/ustawienia');
    // Rola w aktywnej drużynie: „Kierownik” (admin/właściciel) albo „Trener”.
    await expect(karta).toContainText(/Kierownik|Trener/);
  });
});

test.describe('Kalendarz na desktopie', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('belka miesiąca kończy się tam, gdzie karta kalendarza', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    const naglowek = page.locator('section[aria-label="Wybór miesiąca"]');
    const kalendarz = page.locator('section[aria-label="Kalendarz miesiąca"]');
    const panel = page.locator('section[aria-label="Wydarzenia wybranego dnia"]');

    await expect(naglowek).toBeVisible();
    await expect(kalendarz).toBeVisible();
    await expect(panel).toBeVisible();

    const belka = await naglowek.boundingBox();
    const karta = await kalendarz.boundingBox();
    const dzien = await panel.boundingBox();

    // Wcześniej belka rozciągała się na całą szerokość strony, czyli biegła też
    // nad prawą kolumną — teraz ma dokładnie szerokość karty kalendarza.
    expect(Math.abs((belka?.x ?? 0) - (karta?.x ?? 0))).toBeLessThanOrEqual(1);
    expect(
      Math.abs((belka?.x ?? 0) + (belka?.width ?? 0) - ((karta?.x ?? 0) + (karta?.width ?? 0))),
    ).toBeLessThanOrEqual(1);

    // I nie wchodzi w kolumnę panelu dnia.
    expect((belka?.x ?? 0) + (belka?.width ?? 0)).toBeLessThanOrEqual(dzien?.x ?? 0);
  });

  test('belka miesiąca trzyma podsumowanie, okresy wolne i „Dodaj” w jednym wierszu', async ({
    page,
  }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    const naglowek = page.locator('section[aria-label="Wybór miesiąca"]');
    await expect(naglowek).toBeVisible();

    // Od `md` belka to jeden wiersz: nawigacja miesięcy po lewej, akcje po prawej.
    const pasek = naglowek.getByTestId('pasek-miesiaca');
    const pigulka = naglowek.getByTestId('pasek-podsumowania');
    const okresy = naglowek.getByTestId('przycisk-okresy-wolne');
    const dodaj = pasek.getByRole('link', { name: 'Nowe wydarzenie' });
    await expect(pigulka).toBeVisible();
    await expect(okresy).toBeVisible();
    await expect(dodaj).toBeVisible();
    await expect(dodaj).toHaveAttribute('href', /^\/kalendarz\/nowy\?data=\d{4}-\d{2}-\d{2}$/);

    // Pigułka siedzi WEWNĄTRZ paska — pełnoszerokościowy wiersz podsumowania
    // został wyłącznie na telefonie, więc w całym DOM jest tylko jedna pigułka.
    await expect(pasek.getByTestId('pasek-podsumowania')).toHaveCount(1);
    await expect(page.getByTestId('pasek-podsumowania')).toHaveCount(1);

    // Wszystkie kontrolki leżą w jednej linii i belka nie rozjeżdża się na dwa rzędy.
    const ramki = await Promise.all(
      [pasek, pigulka, okresy, dodaj].map((element) => element.boundingBox()),
    );
    const srodki = ramki.map((ramka) => (ramka?.y ?? 0) + (ramka?.height ?? 0) / 2);
    for (const srodek of srodki.slice(1)) {
      expect(Math.abs(srodek - srodki[0])).toBeLessThanOrEqual(8);
    }
    expect(ramki[0]?.height ?? 0).toBeLessThan(64);

    // Panel czterech kategorii startuje otwarty i rozwija się pod paskiem.
    await expect(pigulka).toHaveAttribute('aria-expanded', 'true');
    const kategorie = naglowek.locator('#podsumowanie-miesiaca');
    await expect(kategorie).toBeVisible();
    for (const kategoria of ['Treningi', 'Mecze', 'Sparingi', 'Turnieje']) {
      await expect(kategorie.getByText(kategoria, { exact: true })).toBeVisible();
    }
  });
});

/**
 * Telefony 360–412 px to najwęższy realny zakres Androida. Sprawdzamy cztery
 * szerokości, bo 360 px (Galaxy A-series) łamie układy, które przy 390 px
 * (iPhone) jeszcze się mieszczą. `scrollWidth` elementu, a nie całej strony,
 * łapie przycięty tytuł miesiąca i nazwę drużyny, zanim zrobią poziomy scroll.
 */
test.describe('Kalendarz 360–412 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('pasek miesiąca, TopBar i kratki dni mieszczą się na każdej szerokości', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    for (const szerokosc of [360, 384, 390, 412]) {
      await page.setViewportSize({ width: szerokosc, height: 844 });
      await page.goto('/kalendarz');
      await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });

      const pozaEkranem = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(pozaEkranem, `poziomy scroll strony przy ${szerokosc} px`).toBeLessThanOrEqual(1);

      // Pasek miesiąca: cztery kontrolki w jednym rzędzie, nic nie wychodzi
      // poza kartę i poza ekran.
      const pasek = page.getByTestId('pasek-miesiaca');
      await expect(pasek).toBeVisible();
      const ramkaPaska = await pasek.boundingBox();
      expect(ramkaPaska).not.toBeNull();
      expect(ramkaPaska?.x ?? -1, `lewa krawędź paska @${szerokosc}`).toBeGreaterThanOrEqual(0);
      expect(
        (ramkaPaska?.x ?? 0) + (ramkaPaska?.width ?? 0),
        `prawa krawędź paska @${szerokosc}`,
      ).toBeLessThanOrEqual(szerokosc + 1);
      expect(
        await pasek.evaluate((el) => el.scrollWidth - el.clientWidth),
        `pasek miesiąca przycina treść @${szerokosc}`,
      ).toBeLessThanOrEqual(1);

      // Strzałki i przycisk okresów wolnych mają pełne 44×44 px — poniżej tego
      // Apple HIG uznaje cel dotyku za zbyt mały.
      const kontrolki = [
        { nazwa: 'Poprzedni miesiąc', przycisk: pasek.getByRole('button', { name: 'Poprzedni miesiąc' }) },
        { nazwa: 'Następny miesiąc', przycisk: pasek.getByRole('button', { name: 'Następny miesiąc' }) },
        { nazwa: 'Okresy wolne', przycisk: pasek.getByRole('button', { name: /^Okresy wolne/ }) },
      ];
      for (const { nazwa, przycisk } of kontrolki) {
        const pole = await przycisk.boundingBox();
        expect(pole?.width ?? 0, `${nazwa} szerokość @${szerokosc}`).toBeGreaterThanOrEqual(44);
        expect(pole?.height ?? 0, `${nazwa} wysokość @${szerokosc}`).toBeGreaterThanOrEqual(44);
      }

      // Tytuł miesiąca nie może być przycięty do „Grudzień…”.
      const tytulMiesiaca = pasek
        .locator('button[aria-expanded][aria-label^="Wybór"]')
        .locator('span')
        .first();
      expect(
        await tytulMiesiaca.evaluate((el) => el.scrollWidth - el.clientWidth),
        `tytuł miesiąca przycięty @${szerokosc}`,
      ).toBeLessThanOrEqual(1);

      // Nazwa aktywnej drużyny w TopBarze ma własny limit `max-w`, ale pełna
      // nazwa „KS Wielopole 2014” musi się zmieścić bez wielokropka.
      const topbar = page.getByTestId('topbar-druzyna');
      await expect(topbar).toBeVisible();
      const poleTopbara = await topbar.boundingBox();
      expect(poleTopbara?.height ?? 0, `TopBar wysokość @${szerokosc}`).toBeGreaterThanOrEqual(44);
      const nazwaDruzyny = topbar.locator('span.truncate').first();
      expect(
        await nazwaDruzyny.evaluate((el) => el.scrollWidth - el.clientWidth),
        `nazwa drużyny przycięta @${szerokosc}`,
      ).toBeLessThanOrEqual(1);

      // Kratka dnia to podstawowy cel dotyku w kalendarzu.
      const zaMale = await page.locator('[data-dzien]').evaluateAll((els) =>
        els
          .filter((el) => {
            const ramka = el.getBoundingClientRect();
            return ramka.width < 44 || ramka.height < 44;
          })
          .map((el) => ({
            dzien: el.getAttribute('data-dzien'),
            szerokosc: Math.round(el.getBoundingClientRect().width),
            wysokosc: Math.round(el.getBoundingClientRect().height),
          })),
      );
      expect(zaMale, `kratki dnia mniejsze niż 44×44 @${szerokosc}`).toEqual([]);
    }
  });
});


test.describe('Kalendarz przy 150% tekstu (360 px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('pasek miesiąca, TopBar i dolna nawigacja nie przewijają się w poziomie', async ({
    page,
  }) => {
    await page.goto('/kalendarz');
    await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });

    // Android „Duży tekst” / iOS „Większy tekst” podnoszą root font. Nasze
    // paski mają wtedy stałe `px` i muszą nadal mieścić treść.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '24px';
    });
    await page.waitForTimeout(150);

    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);

    const pasek = page.getByTestId('pasek-miesiaca');
    expect(
      await pasek.evaluate((el) => el.scrollWidth - el.clientWidth),
      'pasek miesiąca przewija się w poziomie przy 150%',
    ).toBeLessThanOrEqual(1);

    const topbar = page.getByTestId('topbar-druzyna');
    // Kropka koloru drużyny to też `span` — imię szukamy po `truncate`.
    const nazwaDruzyny = topbar.locator('span.truncate').first();
    expect(
      await nazwaDruzyny.evaluate((el) => el.scrollWidth - el.clientWidth),
      'nazwa drużyny przycięta przy 150%',
    ).toBeLessThanOrEqual(1);

    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    expect(
      await dolna.evaluate((el) => el.scrollWidth - el.clientWidth),
      'dolna nawigacja przewija się w poziomie przy 150%',
    ).toBeLessThanOrEqual(1);

    const przycieteEtykiety = await dolna.locator('ul a span, ul button span').evaluateAll((els) =>
      els
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => (el.textContent ?? '').trim()),
    );
    expect(przycieteEtykiety).toEqual([]);
  });
});

/**
 * iPhone 390×844 z Home Indicatorem (safe area 34 px). Chromium poza trybem
 * PWA nie raportuje `env()`, więc podstawiamy tę samą zmienną, której używa CSS.
 */
test.describe('Safe area iPhone (390×844, inset 34 px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('dolna nawigacja leży nad systemową kreską (34 px), a FAB i treść nad nią', async ({
    page,
  }) => {
    await page.goto('/kalendarz');
    await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });

    await ustawSafeAreaDolna(page, 34);
    await page.waitForTimeout(100);

    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    const ramkaNawigacji = await dolna.boundingBox();
    expect(ramkaNawigacji).not.toBeNull();

    // Szklana kapsuła stoi na `bottom-[var(--nav-bottom)]` = `max(0px, safe-area
    // - 12 px)`: schodzi 12 px w głąb strefy bezpiecznej, czyli 22 px od dolnej
    // krawędzi (34 px Home Indicatora minus 12 px) i nie nachodzi na kreskę.
    const widok = await page.evaluate(() => document.documentElement.clientWidth);
    const odstepPaskaOdDolu =
      844 - ((ramkaNawigacji?.y ?? 0) + (ramkaNawigacji?.height ?? 0));
    expect(odstepPaskaOdDolu).toBeGreaterThanOrEqual(21);
    expect(odstepPaskaOdDolu).toBeLessThanOrEqual(23);
    expect(ramkaNawigacji?.x ?? 0).toBeGreaterThanOrEqual(11);
    expect(ramkaNawigacji?.x ?? 0).toBeLessThanOrEqual(13);
    expect(Math.abs((ramkaNawigacji?.width ?? 0) - (widok - 24))).toBeLessThanOrEqual(1);

    const lista = dolna.locator('ul');
    const ramkaListy = await lista.boundingBox();
    const odstepDolu = 844 - ((ramkaListy?.y ?? 0) + (ramkaListy?.height ?? 0));
    // Kapsuła: border 1 px + `p-1.5` 6 px = 7 px nad dolną krawędź kapsuły,
    // czyli 22 + 7 = 29 px od dołu ekranu.
    expect(odstepDolu).toBeGreaterThanOrEqual(28);
    expect(odstepDolu).toBeLessThanOrEqual(30);

    // FAB ma stać nad paskiem, a nie nachodzić na jego górną krawędź.
    const fab = page.getByRole('link', { name: 'Dodaj wydarzenie', exact: true });
    const ramkaFaba = await fab.boundingBox();
    expect((ramkaFaba?.y ?? 0) + (ramkaFaba?.height ?? 0)).toBeLessThanOrEqual(
      ramkaNawigacji?.y ?? 0,
    );

    // Główne `pb` rezerwuje `8.5rem + var(--safe-bottom)` (136 + 34 = 170 px),
    // bo kapsuła stoi na `--nav-bottom` (22 px od krawędzi). Wewnętrzny kontener
    // dokłada pb-4, więc ostatnia karta nie chowa się pod kapsułą po
    // przewinięciu na sam dół.
    const paddingMain = await page
      .locator('main')
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
    expect(paddingMain).toBeGreaterThanOrEqual(168);
    expect(paddingMain).toBeLessThanOrEqual(172);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(50);

    const panel = page.getByTestId('panel-dnia');
    const ramkaPanelu = await panel.boundingBox();
    const ramkaNawigacjiPoScrollu = await dolna.boundingBox();
    expect((ramkaPanelu?.y ?? 0) + (ramkaPanelu?.height ?? 0)).toBeLessThanOrEqual(
      ramkaNawigacjiPoScrollu?.y ?? 0,
    );
  });
});

/**
 * Najczęstsze ekrany Androida i iPhone'a. Dla każdego sprawdzamy:
 *  • brak poziomego przewijania strony,
 *  • pływająca kapsuła nawigacji z pięcioma podpisami ma marginesy boczne,
 *    leży przy dolnej krawędzi i nic nie jest ucięte,
 *  • FAB i ostatni element treści po przewinięciu na dół są nad paskiem
 *    (padding `<main>` rezerwuje miejsce na nawigację).
 */
// Serwer wybiera widok mobilny pulpitu po User-Agencie (`lib/device.ts`),
// a nie po szerokości okna — bez mobilnego UA Playwright dostaje desktopowy
// `DashboardClient` bez FAB-a mobilnego (`BottomNav` i tak jest widoczny,
// bo chowa go dopiero `md:hidden`).
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

test.describe('Ekrany Android i iPhone — nawigacja, FAB i treść', () => {
  test.use({ userAgent: MOBILE_UA, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  const EKRANY = [
    { nazwa: 'Android 360×740', width: 360, height: 740 },
    { nazwa: 'Android 412×915', width: 412, height: 915 },
    { nazwa: 'iPhone 390×844', width: 390, height: 844 },
  ] as const;

  for (const ekran of EKRANY) {
    test(`${ekran.nazwa}: brak poziomego scrolla, pełne etykiety i treść nad paskiem`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: ekran.width, height: ekran.height });
      await page.goto('/dashboard');
      await waitForPage(page);

      const pozaEkranem = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(pozaEkranem, `poziomy scroll @${ekran.nazwa}`).toBeLessThanOrEqual(1);

      const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
      await expect(dolna).toBeVisible();
      // Ten describe ma mobilny UA Androida — serwer ma wybrać wariant Android
      // zarówno dla nawigacji, jak i pulpitu (osobne pliki od iOS).
      await expect(dolna).toHaveAttribute('data-platforma', 'android');
      await expect(page.locator('[data-wariant-pulpitu="android"]')).toBeVisible();
      await expect(page.locator('[data-wariant-pulpitu="ios"]')).toHaveCount(0);
      const widok = await page.evaluate(() => ({
        szerokosc: document.documentElement.clientWidth,
        wysokosc: window.innerHeight,
      }));
      const ramkaNawigacji = await dolna.boundingBox();
      expect(ramkaNawigacji).not.toBeNull();
      expect(ramkaNawigacji?.x ?? 0, `lewy margines @${ekran.nazwa}`).toBeGreaterThanOrEqual(11);
      expect(ramkaNawigacji?.x ?? 0, `lewy margines @${ekran.nazwa}`).toBeLessThanOrEqual(13);
      const oczekiwanaSzerokosc = widok.szerokosc - 24;
      expect(
        Math.abs((ramkaNawigacji?.width ?? 0) - oczekiwanaSzerokosc),
        `szerokość kapsuły @${ekran.nazwa}`,
      ).toBeLessThanOrEqual(1);
      const odstepOdDolu =
        widok.wysokosc - ((ramkaNawigacji?.y ?? 0) + (ramkaNawigacji?.height ?? 0));
      expect(odstepOdDolu, `odstęp kapsuły od dołu @${ekran.nazwa}`).toBeGreaterThanOrEqual(0);
      expect(odstepOdDolu, `odstęp kapsuły od dołu @${ekran.nazwa}`).toBeLessThanOrEqual(1);
      expect(Math.round(ramkaNawigacji?.height ?? 0), `wysokość kapsuły @${ekran.nazwa}`).toBe(62);

      const etykiety = dolna.locator('ul a span, ul button span');
      await expect(etykiety).toHaveCount(5);
      const przyciete = await etykiety.evaluateAll((els) =>
        els
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => (el.textContent ?? '').trim()),
      );
      expect(przyciete, `ucięte etykiety @${ekran.nazwa}`).toEqual([]);

      // FAB („+”) stoi nad paskiem, a nie na nim.
      const fab = page.locator('a[aria-label="Dodaj wydarzenie"]:visible').first();
      await expect(fab).toBeVisible();
      const ramkaFaba = await fab.boundingBox();
      expect(ramkaFaba?.width, `szerokość FAB @${ekran.nazwa}`).toBe(56);
      expect(ramkaFaba?.height, `wysokość FAB @${ekran.nazwa}`).toBe(56);
      const odstepFabaOdPaska =
        (ramkaNawigacji?.y ?? 0) -
        ((ramkaFaba?.y ?? 0) + (ramkaFaba?.height ?? 0));
      expect(odstepFabaOdPaska, `odstęp FAB od paska @${ekran.nazwa}`).toBeGreaterThanOrEqual(8);
      expect(odstepFabaOdPaska, `odstęp FAB od paska @${ekran.nazwa}`).toBeLessThanOrEqual(12);
      expect(
        (ramkaFaba?.y ?? 0) + (ramkaFaba?.height ?? 0),
        `FAB nachodzi na pasek @${ekran.nazwa}`,
      ).toBeLessThanOrEqual(ramkaNawigacji?.y ?? 0);

      // Po przewinięciu na sam dół ostatnia akcja w treści jest nad paskiem.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(80);
      const paddingMain = await page
        .locator('main')
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
      expect(paddingMain, `padding <main> @${ekran.nazwa}`).toBeGreaterThanOrEqual(120);

      const ostatniaAkcja = page.locator('main a[href="/kadra"]:visible').last();
      await expect(ostatniaAkcja).toBeVisible();
      const ramkaAkcji = await ostatniaAkcja.boundingBox();
      const ramkaNawigacjiPoScrollu = await dolna.boundingBox();
      const ramkaFabaPoScrollu = await fab.boundingBox();
      const gornaKrawedzPrzeszkod = Math.min(
        ramkaNawigacjiPoScrollu?.y ?? Number.POSITIVE_INFINITY,
        ramkaFabaPoScrollu?.y ?? Number.POSITIVE_INFINITY,
      );
      expect(
        (ramkaAkcji?.y ?? 0) + (ramkaAkcji?.height ?? 0),
        `treść chowa się pod paskiem lub FAB-em @${ekran.nazwa}`,
      ).toBeLessThanOrEqual(gornaKrawedzPrzeszkod);
    });
  }
});

test.describe('Android — kompaktowy pasek i FAB w obu motywach', () => {
  test.use({ userAgent: MOBILE_UA, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('360 px i 390×844: 48 px pozycje, 18 px ikony, FAB 56 px nad paskiem', async ({
    page,
  }) => {
    test.setTimeout(120_000);

    for (const motyw of ['light', 'dark'] as const) {
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const ekran of [
        { nazwa: '360×800', width: 360, height: 800 },
        { nazwa: '390×844', width: 390, height: 844 },
      ] as const) {
        await page.setViewportSize({ width: ekran.width, height: ekran.height });
        await page.goto('/kalendarz');
        await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });

        const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
        await expect(dolna).toBeVisible();
        await expect(dolna).toHaveAttribute('data-platforma', 'android');

        // Szklana kapsuła (wersja „bardziej szklana”): krycie tafli 48%
        // (ciemny) / 60% (jasny) + jedno rozmycie tła 20 px z saturacją 180%.
        // Etykiety zachowują kolory tokenów i nie są ucięte, także nad kartami
        // z tekstem i kolorowymi pigułkami kalendarza.
        const szklo = await dolna.evaluate((el) => {
          const styl = getComputedStyle(el);
          const tlo = styl.backgroundColor;
          const alfa =
            tlo.match(/\/\s*([\d.]+)\)/) ?? tlo.match(/rgba\([^)]*,\s*([\d.]+)\)/);
          const etykiety = [...el.querySelectorAll('ul a, ul button')].map((link) => {
            const span = link.querySelector('span');
            return {
              aktywna: link.getAttribute('aria-current') === 'page',
              kolor: span ? getComputedStyle(span).color : '',
              rozmiar: span ? parseFloat(getComputedStyle(span).fontSize) : 0,
              przycieta: span ? span.scrollWidth > span.clientWidth + 1 : true,
            };
          });
          return {
            alfa: alfa ? Number(alfa[1]) : null,
            blur: styl.backdropFilter,
            etykiety,
          };
        });
        expect(szklo.alfa, `przezroczystość paska ${motyw} @${ekran.nazwa}`).toBeCloseTo(
          motyw === 'light' ? 0.6 : 0.48,
          2,
        );
        expect(szklo.blur, `rozmycie paska ${motyw} @${ekran.nazwa}`).toContain(
          'blur(20px)',
        );
        expect(szklo.blur, `saturacja paska ${motyw} @${ekran.nazwa}`).toContain(
          'saturate',
        );
        const kolory =
          motyw === 'light'
            ? { aktywna: 'rgb(21, 128, 61)', nieaktywna: 'rgba(15, 23, 42, 0.65)' }
            : { aktywna: 'rgb(74, 222, 128)', nieaktywna: 'rgba(255, 255, 255, 0.55)' };
        expect(szklo.etykiety).toHaveLength(5);
        for (const etykieta of szklo.etykiety) {
          expect(etykieta.kolor, `kolor etykiety ${motyw} @${ekran.nazwa}`).toBe(
            etykieta.aktywna ? kolory.aktywna : kolory.nieaktywna,
          );
          expect(
            etykieta.rozmiar,
            `rozmiar etykiety ${motyw} @${ekran.nazwa}`,
          ).toBeGreaterThanOrEqual(12);
          expect(etykieta.przycieta, `ucięta etykieta ${motyw} @${ekran.nazwa}`).toBe(
            false,
          );
        }

        const ramkaNawigacji = await dolna.boundingBox();
        expect(ramkaNawigacji).not.toBeNull();

        const odstepPaska =
          ekran.height - ((ramkaNawigacji?.y ?? 0) + (ramkaNawigacji?.height ?? 0));
        expect(
          odstepPaska,
          `odstęp paska od dołu ${motyw} @${ekran.nazwa}`,
        ).toBeGreaterThanOrEqual(0);
        expect(
          odstepPaska,
          `odstęp paska od dołu ${motyw} @${ekran.nazwa}`,
        ).toBeLessThanOrEqual(1);
        expect(
          Math.round(ramkaNawigacji?.height ?? 0),
          `wysokość paska ${motyw} @${ekran.nazwa}`,
        ).toBe(62);

        const pozycje = await dolna.locator('ul a, ul button').evaluateAll((els) =>
          els.map((el) => {
            const ramka = el.getBoundingClientRect();
            return { szerokosc: ramka.width, wysokosc: ramka.height };
          }),
        );
        expect(
          pozycje.every((p) => p.wysokosc >= 48),
          `cel dotyku < 48 px ${motyw} @${ekran.nazwa}`,
        ).toBe(true);

        const ikony = await dolna.locator('ul a svg, ul button svg').evaluateAll((els) =>
          els.map((el) => {
            const ramka = el.getBoundingClientRect();
            return { szerokosc: ramka.width, wysokosc: ramka.height };
          }),
        );
        expect(
          ikony.every((i) => Math.round(i.szerokosc) === 18 && Math.round(i.wysokosc) === 18),
          `ikony inne niż 18 px ${motyw} @${ekran.nazwa}`,
        ).toBe(true);

        const fab = page.locator('a[aria-label="Dodaj wydarzenie"]:visible').first();
        await expect(fab).toBeVisible();
        const ramkaFaba = await fab.boundingBox();
        expect(ramkaFaba?.width, `szerokość FAB ${motyw} @${ekran.nazwa}`).toBe(56);
        expect(ramkaFaba?.height, `wysokość FAB ${motyw} @${ekran.nazwa}`).toBe(56);
        const odstepFaba =
          (ramkaNawigacji?.y ?? 0) -
          ((ramkaFaba?.y ?? 0) + (ramkaFaba?.height ?? 0));
        expect(
          odstepFaba,
          `odstęp FAB od paska ${motyw} @${ekran.nazwa}`,
        ).toBeGreaterThanOrEqual(8);
        expect(
          odstepFaba,
          `odstęp FAB od paska ${motyw} @${ekran.nazwa}`,
        ).toBeLessThanOrEqual(12);

        const paddingMain = await page
          .locator('main')
          .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
        expect(
          paddingMain,
          `padding <main> ${motyw} @${ekran.nazwa}`,
        ).toBeGreaterThanOrEqual(120);

        // Po przewinięciu na sam dół karta wybranego dnia kończy się nad FAB-em.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(50);
        const panel = page.getByTestId('panel-dnia');
        const ramkaPanelu = await panel.boundingBox();
        const ramkaFabaPoScrollu = await fab.boundingBox();
        expect(
          (ramkaPanelu?.y ?? 0) + (ramkaPanelu?.height ?? 0),
          `panel dnia pod FAB-em ${motyw} @${ekran.nazwa}`,
        ).toBeLessThanOrEqual(ramkaFabaPoScrollu?.y ?? 0);

        const pozaEkranem = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(pozaEkranem, `poziomy scroll ${motyw} @${ekran.nazwa}`).toBeLessThanOrEqual(1);
      }
    }
  });
});

test.describe('Pulpit mobilny — harmonogram 360–412 px w obu motywach', () => {
  test.use({ userAgent: MOBILE_UA, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('powitanie, karta Dziś, tydzień i skróty Kadra/Plan mieszczą się bez poziomego scrolla', async ({
    page,
  }) => {
    test.setTimeout(180_000);

    for (const motyw of ['light', 'dark'] as const) {
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const szerokosc of [360, 390, 412] as const) {
        await page.setViewportSize({ width: szerokosc, height: 844 });
        await page.goto('/dashboard');
        await waitForPage(page);

        const pozaEkranem = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(pozaEkranem, `poziomy scroll ${motyw} @${szerokosc}`).toBeLessThanOrEqual(1);

        // Mobilny Pulpit nie ma górnego paska z logo i wyborem drużyny —
        // herb jest już częścią wiersza powitania.
        await expect(page.getByTestId('topbar-druzyna')).toBeHidden();
        await expect(page.locator('section[aria-label="Powitanie"]')).toBeVisible();
        const dzis = page.locator('section[aria-label="Dziś"]');
        await expect(dzis).toBeVisible();

        // Mobilny Pulpit zawsze pokazuje bieżący tydzień — bez wiersza
        // z zakresem dat i strzałkami zmiany tygodnia.
        await expect(page.getByRole('link', { name: 'Poprzedni tydzień' })).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Następny tydzień' })).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Wróć do bieżącego' })).toHaveCount(0);
        await expect(page.locator('main a[href^="/dashboard?w="]')).toHaveCount(0);

        // Mobilny Pulpit nie ma karty FREKWENCJA ani listy NADCHODZĄCE.
        await expect(page.locator('main').getByText(/Frekwencja ·/i)).toHaveCount(0);
        await expect(page.locator('main').getByText(/^Nadchodzące$/i)).toHaveCount(0);

        // Pod tygodniem zostają dwa skróty obok siebie.
        const skrotKadra = page.locator('main a[href="/kadra"]:visible').last();
        const skrotPlan = page.locator('main a[href="/kalendarz"]:visible').last();
        await expect(skrotKadra).toBeVisible();
        await expect(skrotPlan).toBeVisible();
        await expect(skrotKadra).toHaveText(/Kadra/);
        await expect(skrotPlan).toHaveText(/Plan/);

        // Wiersze wydarzeń (karta Dziś i karty pozostałych dni) mają min. 44 px.
        const zaMale = await page
          .locator('main section[aria-label="Dziś"] a, main .grid a')
          .evaluateAll((els) =>
            els.filter((el) => el.getBoundingClientRect().height < 44).length,
          );
        expect(zaMale, `wiersze < 44 px ${motyw} @${szerokosc}`).toBe(0);

        // FAB 56 px stoi nad pływającą kapsułą, a nie na niej.
        const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
        const ramkaNawigacji = await dolna.boundingBox();
        const fab = page.locator('a[aria-label="Dodaj wydarzenie"]:visible').first();
        const ramkaFaba = await fab.boundingBox();
        expect(
          (ramkaFaba?.y ?? 0) + (ramkaFaba?.height ?? 0),
          `FAB nachodzi na kapsułę ${motyw} @${szerokosc}`,
        ).toBeLessThanOrEqual(ramkaNawigacji?.y ?? 0);

        // Lekka przezroczystość + rozmycie tła, wyraźna obwódka i cień,
        // a sama ikona „+” zostaje w 100% kryjąca.
        const stylFaba = await fab.evaluate((el) => {
          const styl = getComputedStyle(el);
          const tlo = styl.backgroundColor;
          const alfa =
            tlo.match(/\/\s*([\d.]+)\)/) ?? tlo.match(/rgba\([^)]*,\s*([\d.]+)\)/);
          const krawedz = styl.borderTopColor;
          const alfaKrawedzi =
            krawedz.match(/\/\s*([\d.]+)\)/) ??
            krawedz.match(/rgba\([^)]*,\s*([\d.]+)\)/);
          const ikona = el.querySelector('svg');
          return {
            alfa: alfa ? Number(alfa[1]) : null,
            alfaKrawedzi: alfaKrawedzi ? Number(alfaKrawedzi[1]) : null,
            blur: styl.backdropFilter,
            // `text-ok` siedzi na ikonie (`IkonaPlusFab`), nie na przycisku —
            // zielony „+” czytamy z `<svg>`, tak jak w teście ekranów Android/iOS.
            kolor: ikona ? getComputedStyle(ikona).color : styl.color,
            opacity: styl.opacity,
            border: parseFloat(styl.borderTopWidth),
            shadow: styl.boxShadow,
            ikonaOpacity: ikona ? getComputedStyle(ikona).opacity : null,
            ikonaStroke: ikona?.getAttribute('stroke-width') ?? null,
          };
        });
        // Wartości z `app/globals.css`: `--fab-glass-bg` 62% / 48%,
        // `--fab-glass-border` 45% / 42% (jasny / ciemny).
        expect(stylFaba.alfa, `alfa tła FAB ${motyw} @${szerokosc}`).toBeCloseTo(
          motyw === 'light' ? 0.62 : 0.48,
          2,
        );
        expect(stylFaba.alfaKrawedzi, `alfa obwódki FAB ${motyw} @${szerokosc}`).toBeCloseTo(
          motyw === 'light' ? 0.45 : 0.42,
          2,
        );
        expect(stylFaba.blur, `rozmycie FAB ${motyw} @${szerokosc}`).toContain('blur(8px)');
        expect(stylFaba.blur, `saturacja FAB ${motyw} @${szerokosc}`).toContain('saturate');
        expect(stylFaba.kolor, `kolor ikony FAB ${motyw} @${szerokosc}`).toBe(
          motyw === 'light' ? 'rgb(21, 128, 61)' : 'rgb(74, 222, 128)',
        );
        expect(stylFaba.opacity, `opacity kontenera FAB ${motyw} @${szerokosc}`).toBe('1');
        expect(stylFaba.ikonaOpacity, `opacity ikony FAB ${motyw} @${szerokosc}`).toBe('1');
        expect(stylFaba.ikonaStroke, `grubość kreski FAB ${motyw} @${szerokosc}`).toBe('2.5');
        expect(stylFaba.border, `ramka FAB ${motyw} @${szerokosc}`).toBeGreaterThanOrEqual(1);
        expect(stylFaba.shadow, `cień FAB ${motyw} @${szerokosc}`).not.toBe('none');

        // Wiersze wydarzeń po czasie są wyszarzone, ale bez tekstowego
        // dopisku „zakończony” (informacja zostaje w aria-label linku).
        const widoczneZakonczone = await page.getByText('zakończony', { exact: true }).count();
        expect(
          widoczneZakonczone,
          `widoczny status „zakończony” ${motyw} @${szerokosc}`,
        ).toBe(0);

        // Po przewinięciu na sam dół skróty Kadra/Plan mają oddech nad
        // pływającą kapsułą i szklanym FAB-em, w jednym wierszu obok siebie.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(80);
        const ramkaKadra = await skrotKadra.boundingBox();
        const ramkaPlan = await skrotPlan.boundingBox();
        const ramkaNawigacjiDol = await dolna.boundingBox();
        const ramkaFabaDol = await fab.boundingBox();
        const gornaKrawedzPrzeszkod = Math.min(
          ramkaNawigacjiDol?.y ?? Number.POSITIVE_INFINITY,
          ramkaFabaDol?.y ?? Number.POSITIVE_INFINITY,
        );
        expect(
          (ramkaKadra?.y ?? 0) + (ramkaKadra?.height ?? 0),
          `Kadra pod paskiem lub FAB-em ${motyw} @${szerokosc}`,
        ).toBeLessThanOrEqual(gornaKrawedzPrzeszkod);
        expect(
          (ramkaPlan?.y ?? 0) + (ramkaPlan?.height ?? 0),
          `Plan pod paskiem lub FAB-em ${motyw} @${szerokosc}`,
        ).toBeLessThanOrEqual(gornaKrawedzPrzeszkod);
        expect(
          Math.abs((ramkaKadra?.y ?? 0) - (ramkaPlan?.y ?? 0)),
          `Kadra i Plan w jednym wierszu ${motyw} @${szerokosc}`,
        ).toBeLessThanOrEqual(1);
        expect(
          (ramkaKadra?.x ?? 0) + (ramkaKadra?.width ?? 0),
          `Kadra obok Plan ${motyw} @${szerokosc}`,
        ).toBeLessThanOrEqual(ramkaPlan?.x ?? 0);
      }
    }
  });
});

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

test.describe('iPhone — serwer wybiera wariant iOS', () => {
  test.use({ userAgent: IPHONE_UA, hasTouch: true, viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('pulpit i dolna nawigacja używają wariantu iOS i stawiają pasek przy dolnej krawędzi', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await waitForPage(page);

    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    await expect(dolna).toBeVisible();
    await expect(dolna).toHaveAttribute('data-platforma', 'ios');
    await expect(page.locator('[data-wariant-pulpitu="ios"]')).toBeVisible();
    await expect(page.locator('[data-wariant-pulpitu="android"]')).toHaveCount(0);

    await ustawSafeAreaDolna(page, 34);
    await page.waitForTimeout(100);

    const ramka = await dolna.boundingBox();
    expect(ramka).not.toBeNull();
    const odstepOdDolu = 844 - ((ramka?.y ?? 0) + (ramka?.height ?? 0));
    // Kapsuła stoi na `bottom-[var(--nav-bottom)]` = `max(0px, safe-area - 12 px)`:
    // na iPhonie schodzi 12 px w głąb strefy bezpiecznej (34 px → 22 px od
    // krawędzi) i wciąż zostaje nad Home Indicatorem.
    expect(odstepOdDolu).toBeGreaterThanOrEqual(21);
    expect(odstepOdDolu).toBeLessThanOrEqual(23);
    expect(Math.round(ramka?.height ?? 0)).toBe(62);
  });
});

/**
 * Wszystkie pływające „+” muszą mieć identyczną wypukłą taflę liquid glass 3D:
 * 56 px, krycie tła 48% (ciemny) / 62% (jasny), zieloną obwódkę 42% / 45%,
 * rozmycie z saturacją, kopułę i połysk w `.fab-liquid-glass-wrap`, trzy
 * wewnętrzne refleksy `inset` + miękki cień pod kółkiem oraz w pełni kryjącą
 * zieloną ikonę nad refleksami. Sprawdzamy to na każdym ekranie z FAB-em,
 * w obu motywach i na trzech szerokościach telefonu.
 */
async function sprawdzSzklanyFab(fab: Locator, motyw: 'light' | 'dark', opis: string) {
  await expect(fab, `${opis}: widoczny`).toBeVisible();
  const styl = await fab.evaluate((el) => {
    const s = getComputedStyle(el);
    const alfa = (kolor: string) => {
      const m =
        kolor.match(/\/\s*([\d.]+)\)/) ?? kolor.match(/rgba\([^)]*,\s*([\d.]+)\)/);
      return m ? Number(m[1]) : null;
    };
    const ramka = el.getBoundingClientRect();
    const wrap = el.querySelector('.fab-liquid-glass-wrap');
    const ikona = wrap?.querySelector('svg') ?? null;
    const wrapS = wrap ? getComputedStyle(wrap) : null;
    const przed = wrap ? getComputedStyle(wrap, '::before') : null;
    const po = wrap ? getComputedStyle(wrap, '::after') : null;
    const ikonaS = ikona ? getComputedStyle(ikona) : null;
    return {
      szerokosc: ramka.width,
      wysokosc: ramka.height,
      alfaTla: alfa(s.backgroundColor),
      alfaKrawedzi: alfa(s.borderTopColor),
      ramka: parseFloat(s.borderTopWidth),
      blur: s.backdropFilter,
      kolor: s.color,
      opacity: s.opacity,
      cien: s.boxShadow,
      pozycja: s.position,
      wrapCount: el.querySelectorAll('.fab-liquid-glass-wrap').length,
      wrapDisplay: wrapS?.display ?? null,
      wrapOverflow: wrapS?.overflow ?? null,
      wrapRadius: wrapS?.borderRadius ?? null,
      przedContent: przed?.content ?? null,
      przedTlo: przed?.backgroundImage ?? null,
      przedPointer: przed?.pointerEvents ?? null,
      poContent: po?.content ?? null,
      poTlo: po?.backgroundImage ?? null,
      poPointer: po?.pointerEvents ?? null,
      poTransform: po?.transform ?? null,
      ikonaOpacity: ikonaS?.opacity ?? null,
      ikonaStroke: ikona?.getAttribute('stroke-width') ?? null,
      ikonaKolor: ikonaS?.color ?? null,
      ikonaZIndex: ikonaS?.zIndex ?? null,
      ikonaPozycja: ikonaS?.position ?? null,
      ikonaMask:
        ikonaS?.getPropertyValue('mask-image') ||
        ikonaS?.getPropertyValue('-webkit-mask-image') ||
        null,
    };
  });

  expect(styl.szerokosc, `${opis}: szerokość FAB`).toBe(56);
  expect(styl.wysokosc, `${opis}: wysokość FAB`).toBe(56);
  expect(styl.pozycja, `${opis}: pozycja FAB`).toBe('fixed');
  expect(styl.alfaTla, `${opis}: krycie tła`).toBeCloseTo(
    motyw === 'light' ? 0.62 : 0.48,
    2,
  );
  expect(styl.alfaKrawedzi, `${opis}: krycie obwódki`).toBeCloseTo(
    motyw === 'light' ? 0.45 : 0.42,
    2,
  );
  expect(styl.ramka, `${opis}: ramka FAB`).toBeGreaterThanOrEqual(1);
  expect(styl.blur, `${opis}: rozmycie FAB`).toContain('blur(8px)');
  expect(styl.blur, `${opis}: saturacja FAB`).toContain('saturate');
  expect(styl.ikonaKolor, `${opis}: kolor ikony`).toBe(
    motyw === 'light' ? 'rgb(21, 128, 61)' : 'rgb(74, 222, 128)',
  );
  expect(styl.opacity, `${opis}: kontener bez przygaszania`).toBe('1');
  expect(styl.ikonaOpacity, `${opis}: ikona w 100%`).toBe('1');
  expect(styl.ikonaStroke, `${opis}: grubość kreski`).toBe('2.5');
  expect(styl.ikonaZIndex, `${opis}: ikona nad refleksami`).toBe('10');
  expect(styl.ikonaPozycja, `${opis}: ikona pozycjonowana`).toBe('relative');
  expect(styl.ikonaMask, `${opis}: brak mask-image na ikonie`).toBe('none');
  expect(styl.cien, `${opis}: cień FAB`).not.toBe('none');
  expect(
    (styl.cien.match(/inset/g) ?? []).length,
    `${opis}: wewnętrzne refleksy inset`,
  ).toBeGreaterThanOrEqual(3);
  expect(styl.wrapCount, `${opis}: jeden wrap refleksów`).toBe(1);
  expect(styl.wrapDisplay, `${opis}: wrap flex`).toBe('flex');
  expect(styl.wrapOverflow, `${opis}: wrap przycina refleksy`).toBe('hidden');
  expect(parseFloat(styl.wrapRadius ?? '0'), `${opis}: wrap zaokrąglony`).toBeGreaterThanOrEqual(
    28,
  );
  expect(styl.przedContent, `${opis}: kopuła istnieje`).not.toBe('none');
  expect(styl.przedTlo, `${opis}: kopuła ma gradient`).not.toBe('none');
  expect(styl.przedPointer, `${opis}: kopuła nie łapie dotyku`).toBe('none');
  expect(styl.poContent, `${opis}: połysk istnieje`).not.toBe('none');
  expect(styl.poTlo, `${opis}: połysk ma gradient`).not.toBe('none');
  expect(styl.poPointer, `${opis}: połysk nie łapie dotyku`).toBe('none');
}


test.describe('Szklane FAB-y na telefonie — wszystkie ekrany i motywy', () => {
  test.use({ userAgent: MOBILE_UA, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('360/390/412 px: Pulpit, Kalendarz, Kadra i Drużyny mają ten sam szklany „+”', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const ekrany = [360, 390, 412] as const;
    const trasy = [
      {
        nazwa: 'Pulpit',
        sciezka: '/dashboard',
        selektor: 'a[aria-label="Dodaj wydarzenie"]:visible',
      },
      {
        nazwa: 'Kalendarz',
        sciezka: '/kalendarz',
        selektor: 'a[aria-label="Dodaj wydarzenie"]:visible',
      },
      {
        nazwa: 'Kadra',
        sciezka: '/kadra',
        selektor: 'button[aria-label="Dodaj zawodnika"]:visible',
      },
      {
        nazwa: 'Drużyny',
        sciezka: '/druzyny',
        selektor: 'a[aria-label="Dodaj nową drużynę"]:visible',
      },
    ] as const;

    for (const motyw of ['light', 'dark'] as const) {
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const szerokosc of ekrany) {
        await page.setViewportSize({ width: szerokosc, height: 844 });
        for (const trasa of trasy) {
          await page.goto(trasa.sciezka);
          await waitForPage(page);
          if (trasa.sciezka === '/kalendarz') {
            await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });
          }
          const fab = page.locator(trasa.selektor).first();
          await sprawdzSzklanyFab(fab, motyw, `${trasa.nazwa} ${motyw} @${szerokosc}px`);

          const pozaEkranem = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          expect(
            pozaEkranem,
            `${trasa.nazwa} ${motyw} @${szerokosc}px: poziomy scroll`,
          ).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});


test.describe('Szklane FAB-y na desktopie — wszystkie motywy', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Pulpit, Kalendarz i Drużyny mają ten sam szklany „+”', async ({ page }) => {
    test.setTimeout(120_000);
    const trasy = [
      {
        nazwa: 'Pulpit',
        sciezka: '/dashboard',
        selektor: 'button[aria-label="Dodaj wydarzenie"]:visible',
      },
      {
        nazwa: 'Kalendarz',
        sciezka: '/kalendarz',
        selektor: 'a[aria-label="Dodaj wydarzenie"]:visible',
      },
      {
        nazwa: 'Drużyny',
        sciezka: '/druzyny',
        selektor: 'a[aria-label="Dodaj nową drużynę"]:visible',
      },
    ] as const;

    for (const motyw of ['light', 'dark'] as const) {
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const trasa of trasy) {
        await page.goto(trasa.sciezka);
        await waitForPage(page);
        if (trasa.sciezka === '/kalendarz') {
          await page.locator('[data-dzien]').first().waitFor({ state: 'visible' });
        }
        const fab = page.locator(trasa.selektor).first();
        await sprawdzSzklanyFab(fab, motyw, `${trasa.nazwa} ${motyw} desktop`);

        const transformPrzed = await fab.evaluate(
          (el) => getComputedStyle(el.querySelector('.fab-liquid-glass-wrap')!, '::after').transform,
        );
        await fab.hover();
        await expect
          .poll(
            async () =>
              fab.evaluate((el) => {
                const bg = getComputedStyle(el).backgroundColor;
                const m = bg.match(/\/\s*([\d.]+)\)/);
                return m ? Number(m[1]) : null;
              }),
            { message: `${trasa.nazwa} ${motyw} desktop: tło po najechaniu` },
          )
          .toBeCloseTo(motyw === 'light' ? 0.78 : 0.62, 2);
        await expect
          .poll(
            async () =>
              fab.evaluate(
                (el) =>
                  getComputedStyle(
                    el.querySelector('.fab-liquid-glass-wrap')!,
                    '::after',
                  ).transform,
              ),
            { message: `${trasa.nazwa} ${motyw} desktop: przesunięcie refleksu` },
          )
          .not.toBe(transformPrzed);
      }
    }
  });
});

