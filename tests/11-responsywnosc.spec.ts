import { test, expect } from '@playwright/test';
import { login, waitForPage } from './helpers';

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

    // Sprawdźmy, czy możemy nawigować z dolnego paska
    await bottomNav.locator('text="Kadra"').click();
    await page.waitForURL('/kadra');

    await bottomNav.locator('text="Statystyki"').click();
    await page.waitForURL('/statystyki');
  });

  test('Kalendarz: podsumowanie nad siatką, nagłówek w jednej linii', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    const naglowek = page.locator('section[aria-label="Wybór miesiąca"]');
    const pasek = page.locator('section[aria-label="Podsumowanie miesiąca"]');

    await expect(naglowek).toBeVisible();
    await expect(pasek).toBeVisible();

    // Nagłówek to jeden wiersz (strzałki + tytuł). Pilnujemy wysokości, żeby nie
    // wrócił pasek dwunastu kafelków, który zabierał ~96 px z pierwszego ekranu.
    const wysokoscNaglowka = (await naglowek.boundingBox())?.height ?? 0;
    expect(wysokoscNaglowka).toBeLessThan(64);

    // Podsumowanie miesiąca leży nad siatką, a nie w prawej kolumnie pod nią
    // (na telefonie prawa kolumna ląduje poza pierwszym ekranem).
    // Nagłówki dni są w DOM pisane „Pn” — wersaliki robi dopiero CSS.
    const goraPaska = (await pasek.boundingBox())?.y ?? 0;
    const goraSiatki = (await page.getByText(/^pn$/i).first().boundingBox())?.y ?? 0;
    expect(goraPaska).toBeLessThan(goraSiatki);

    // Nic nie wystaje poza ekran — pasek statystyk przewija się sam, nie stronę.
    const pozaEkranem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pozaEkranem).toBeLessThanOrEqual(1);

    // Wybór miesiąca działa na wąskim ekranie i mieści się w szerokości.
    await page.locator('section[aria-label="Wybór miesiąca"] button[aria-expanded]').click();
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

  test('Dolna nawigacja mieści pełne nazwy bez wielokropka', async ({ page }) => {
    const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
    await expect(dolna).toBeVisible();

    const etykiety = dolna.locator('ul a span');
    await expect(etykiety).toHaveText([
      'Pulpit',
      'Kadra',
      'Kalendarz',
      'Statystyki',
      'Ustawienia',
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

    const miesiace = osX.locator('div');
    await expect(miesiace).toHaveCount(6);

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

    // FAB siedzi 96 px nad dołem ekranu — lista musi mieć tyle samo odstępu,
    // inaczej zasłania „Ustaw jako aktywną” i ołówek ostatniej drużyny.
    const lista = page.getByTestId('lista-druzyn');
    if ((await lista.count()) > 0) {
      const odstep = await lista.evaluate((el) =>
        parseFloat(getComputedStyle(el).paddingBottom),
      );
      expect(odstep).toBeGreaterThanOrEqual(96);
    }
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
});
