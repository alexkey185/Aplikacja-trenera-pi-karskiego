import { test, expect } from '@playwright/test';
import { login, waitForPage } from './helpers';

test.describe('Dane', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('widok danych ładuje się poprawnie', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    // Nagłówek celowo mówi „Dane” (wcześniej „Statystyki”) — trasa bez zmian.
    await expect(page.locator('h1:has-text("Dane")')).toBeVisible({ timeout: 10000 });

    // Sprawdzamy czy kafelki (nowy komponent StatystykiClient) się wyrenderowały
    await expect(page.locator('text="Frekwencja"').first()).toBeVisible();
    await expect(page.locator('text="Treningi"').first()).toBeVisible();
    await expect(page.locator('text="Zawodnicy"').first()).toBeVisible();

    // Sprawdzamy czy sekcja wykresu jest widoczna (na telefonie skrót
    // „Frekwencja · 6 mies.”, od `sm` pełna wersja z pauzą, nie dywizem).
    await expect(page.getByText(/Frekwencja.*6 miesi/).first()).toBeVisible();
    
    // Sprawdzamy czy ranking się wyrenderował
    await expect(page.locator('text="Ranking zawodników"')).toBeVisible();
  });

  test('zmiana okresu działa i nie wyrzuca błędu', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    // Klikamy przycisk presetu "Ostatnie 30 dni" (na desktopie)
    const presetBtn = page.locator('a:has-text("Ostatnie 30 dni")').first();
    if (await presetBtn.isVisible()) {
        await presetBtn.click();
        
        // Czekamy na przeładowanie i sprawdzamy czy URL się zmienił
        await waitForPage(page);
        await expect(page).toHaveURL(/okres=30dni/);
        
        // Upewniamy się, że nie ma ekranu błędu (Error Boundary)
        await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
    }
  });

  test('filtr rodzaju zajęć przełącza Wszystkie / Trening / Motoryczny', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    const filtr = page.getByTestId('statystyki-filtr-typu');
    await expect(filtr).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Wszystkie', exact: true })).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Trening', exact: true })).toBeVisible();
    await expect(filtr.getByRole('link', { name: 'Motoryczny', exact: true })).toBeVisible();

    // Trening: filtr trafia do adresu (odświeżenie i „wstecz” go zachowują).
    await filtr.getByRole('link', { name: 'Trening', exact: true }).click();
    await waitForPage(page);
    await expect(page).toHaveURL(/typ=trening(&|$)/);
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();

    // Motoryczny: przelicza ekran bez błędu i bez surowego klucza z bazy.
    await page.getByTestId('statystyki-filtr-typu')
      .getByRole('link', { name: 'Motoryczny', exact: true })
      .click();
    await waitForPage(page);
    await expect(page).toHaveURL(/typ=trening_motoryczny/);
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('body')).not.toContainText('trening_motoryczny');

    // Powrót do Wszystkie czyści parametr z adresu.
    await page.getByTestId('statystyki-filtr-typu')
      .getByRole('link', { name: 'Wszystkie', exact: true })
      .click();
    await waitForPage(page);
    await expect(page).not.toHaveURL(/typ=/);
  });

  test('pusty stan dla motoryki w okresie bez zajęć nie pokazuje NaN', async ({ page }) => {
    // Deterministycznie pusty miesiąc (styczeń 2000) — niezależnie od danych
    // w bazie. Pusty stan musi być czytelny, a procent nie może dać NaN.
    await page.goto('/statystyki?okres=month&m=2000-01&typ=trening_motoryczny');
    await waitForPage(page);

    await expect(page.getByTestId('statystyki-pusty-stan')).toBeVisible();
    await expect(page.getByTestId('statystyki-pusty-stan')).toContainText('Brak zajęć motorycznych');
    await expect(page.locator('body')).not.toContainText('NaN');
    await expect(page.locator('text="Coś poszło nie tak"')).not.toBeVisible();
  });
});