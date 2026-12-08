import { test, expect } from '@playwright/test';
import { login, otworzModalDniaZKalendarza, waitForPage, zapewnijWydarzenieDzis } from './helpers';

test.describe('Obecność', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('można wejść w obecność pierwszego treningu', async ({ page }) => {
    // Panel dnia jest pusty, gdy w bazie nie ma wydarzeń — dokładamy jedno na
    // dziś, żeby test sprawdzał ścieżkę trenera, a nie pomijał się po cichu.
    await zapewnijWydarzenieDzis(page);

    await page.goto('/kalendarz');
    await waitForPage(page);

    // Wiersz wydarzenia otwiera modal dnia; „Obecność” jest na kafelku w środku.
    const otwarte = await otworzModalDniaZKalendarza(page);
    expect(otwarte).toBe(true);

    await page.locator('a[href*="/obecnosc"]').first().click();
    await page.waitForURL(/\/obecnosc/, { timeout: 10000 });

    await expect(page.locator('h1:has-text("Obecność")')).toBeVisible({
      timeout: 10000,
    });

    // Sprawdź że jest lista zawodników lub „Brak zawodników"
    const maListe = await page.locator('button[title="Obecny"]').count();
    const brakZawodnikow = await page.locator('text=Brak zawodników').count();
    expect(maListe + brakZawodnikow).toBeGreaterThan(0);
  });
});