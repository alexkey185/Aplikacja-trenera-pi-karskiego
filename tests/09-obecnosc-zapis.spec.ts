import { test, expect } from '@playwright/test';
import {
  login,
  otworzModalDniaZKalendarza,
  waitForPage,
  zapewnijWydarzenieDzis,
} from './helpers';

test.describe('Zapisywanie obecności', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);

    // Bez wydarzenia w wybranym dniu panel dnia jest pusty i nie ma czego
    // zapisywać — dokładamy jedno na dziś, żeby test miał realny scenariusz.
    await zapewnijWydarzenieDzis(page);

    await page.goto('/kalendarz');
    await waitForPage(page);
  });

  test('Zapisanie listy obecności działa i pokazuje toast', async ({ page }) => {
    // W kalendarzu wiersz wydarzenia otwiera modal dnia — link do obecności
    // jest dopiero na kafelku.
    const otwarte = await otworzModalDniaZKalendarza(page);
    expect(otwarte).toBe(true);

    await page.locator('a[href*="/obecnosc"]').first().click();
    await page.waitForURL(/\/obecnosc/, { timeout: 10000 });

    // Sprawdź, czy są jacyś zawodnicy
    const pierwszyZawodnik = page.locator('button[title="Obecny"]').first();
    if (await pierwszyZawodnik.count() > 0) {
      // Kliknij, aby zmienić status (np. na Nieobecny, potem z powrotem na Obecny)
      await pierwszyZawodnik.click();
      await page.locator('button[title="Nieobecny"]').first().click();
      
      // Wyślij formularz
      const przyciskZapisz = page.locator('button:has-text("Zapisz obecność")');
      await przyciskZapisz.click();

      // Oczekuj przekierowania i toastu
      await page.waitForURL(/\/kalendarz\?toast=obecnosc_zapisana/, { timeout: 15000 });
      await expect(page.locator('text=Obecność zapisana').first()).toBeVisible();
    }
  });
});