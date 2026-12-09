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
