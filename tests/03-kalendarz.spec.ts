import { test, expect } from '@playwright/test';
import {
  login,
  otworzModalDniaZKalendarza,
  waitForPage,
  zapewnijWydarzenieDzis,
} from './helpers';

test.describe('Kalendarz', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('kalendarz się ładuje', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);
    await expect(page.locator('h1:has-text("Kalendarz")')).toBeVisible({ timeout: 10000 });
  });

  test('nawigacja zmienia miesiąc', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    // Tytuł miesiąca jest przyciskiem otwierającym wybór, więc zmienia się jego
    // nazwa dostępna — łapiemy go po atrybucie, a nie po `textContent`
    // (dwa `span`y w flexie sklejają się bez spacji, choć wizualnie mają gap).
    const tytul = page.locator(
      'section[aria-label="Wybór miesiąca"] button[aria-expanded][aria-label^="Wybór"]',
    );
    const przed = (await tytul.getAttribute('aria-label')) ?? '';

    await page.getByRole('button', { name: 'Następny miesiąc' }).click();
    await expect(tytul).not.toHaveAttribute('aria-label', przed);

    // Poza bieżącym miesiącem pojawia się skrót powrotu do „dziś”.
    await page.getByRole('button', { name: 'Dziś' }).click();
    await expect(tytul).toHaveAttribute('aria-label', przed);
    await expect(page.getByRole('button', { name: 'Dziś' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Poprzedni miesiąc' }).click();
    await expect(tytul).not.toHaveAttribute('aria-label', przed);
  });

  test('wybór miesiąca z rozwijanej listy', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    const sekcja = page.locator('section[aria-label="Wybór miesiąca"]');
    const tytul = sekcja.locator('button[aria-expanded][aria-label^="Wybór"]');
    const kafelki = sekcja.locator('button[aria-pressed]');

    // Domyślnie widać tylko jeden wiersz: strzałki i tytuł.
    await expect(tytul).toHaveAttribute('aria-expanded', 'false');
    await expect(kafelki).toHaveCount(0);

    await tytul.click();
    await expect(tytul).toHaveAttribute('aria-expanded', 'true');
    await expect(kafelki).toHaveCount(12);

    // Zaznaczony jest dokładnie ten miesiąc, który widnieje w tytule.
    const zaznaczony = sekcja.locator('button[aria-pressed="true"]');
    await expect(zaznaczony).toHaveCount(1);

    const nazwaWMiesiacu = (await tytul.innerText()).replace(/\s+/g, ' ').trim().split(' ')[0];
    await expect(zaznaczony).toHaveAttribute(
      'aria-label',
      new RegExp(`^${nazwaWMiesiacu} — \\d+ wydarze`),
    );

    // Escape zamyka listę bez zmiany miesiąca.
    await page.keyboard.press('Escape');
    await expect(tytul).toHaveAttribute('aria-expanded', 'false');
    await expect(kafelki).toHaveCount(0);

    // Wybór innego kafelka przestawia tytuł i zamyka listę.
    await tytul.click();
    const indeksAktywny = await kafelki.evaluateAll((elementy) =>
      elementy.findIndex((element) => element.getAttribute('aria-pressed') === 'true'),
    );
    const docelowy = kafelki.nth((indeksAktywny + 2) % 12);
    const nazwaDocelowa = ((await docelowy.getAttribute('aria-label')) ?? '').split(' — ')[0];

    await docelowy.click();
    await expect(tytul).toContainText(nazwaDocelowa);
    await expect(tytul).toHaveAttribute('aria-expanded', 'false');
    await expect(kafelki).toHaveCount(0);
  });

  test('otwiera formularz nowego treningu', async ({ page }) => {
    await page.goto('/kalendarz/nowy');
    await waitForPage(page);
    await expect(page.locator('h1:has-text("Nowe wydarzenie")')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[name="miejsce"]')).toBeVisible();
  });

  test('przycisk Okresy wolne otwiera panel zarządzania', async ({ page }) => {
    await page.goto('/kalendarz');
    await waitForPage(page);

    await page.getByTestId('przycisk-okresy-wolne').click();
    const panel = page.getByRole('dialog', { name: 'Okresy wolne' });
    await expect(panel).toBeVisible();
    await expect(panel.getByText('Dodaj okres wolny')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  });

  test('klik w wydarzenie otwiera ten sam modal co na pulpicie', async ({ page }) => {
    // Panel dnia pokazuje wydarzenia zaznaczonego dnia, a w czystej bazie nie ma
    // czego klikać — dlatego najpierw dokładamy jedno wydarzenie na dziś.
    await zapewnijWydarzenieDzis(page);

    await page.goto('/kalendarz');
    await waitForPage(page);

    // Wiersz w panelu dnia (zaznaczony na zrzucie trenera) nie prowadzi już
    // wprost do obecności — otwiera modal z kafelkiem wydarzenia.
    const otwarte = await otworzModalDniaZKalendarza(page);
    expect(otwarte).toBe(true);

    const modal = page.getByRole('dialog').filter({ hasText: 'Zaplanowane wydarzenia' });

    // W środku jest to samo, co na pulpicie: edycja i przejście do obecności.
    await expect(modal.locator('a[href$="/edytuj"]').first()).toBeVisible();
    await expect(modal.locator('a[href*="/obecnosc"]').first()).toBeVisible();

    // Modal zamyka się Escape i kliknięciem w tło.
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });
});
