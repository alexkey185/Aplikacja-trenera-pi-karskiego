import { test, expect } from '@playwright/test';

test.describe('Bezpieczeństwo i ochrona ścieżek', () => {
  // Upewniamy się, że w tym teście jesteśmy wylogowani (czysty kontekst)
  test.use({ storageState: { cookies: [], origins: [] } });

  const chronioneSciezki = [
    '/dashboard',
    '/kadra',
    '/kalendarz',
    '/statystyki',
    '/profil',
    '/druzyny',
    '/zawodnicy/nowy',
  ];

  for (const sciezka of chronioneSciezki) {
    test(`Przekierowanie na login dla niezalogowanego: ${sciezka}`, async ({ page }) => {
      // Próbujemy wejść na chronioną stronę
      await page.goto(sciezka);

      // Oczekujemy, że aplikacja przekieruje nas na ekran logowania
      await expect(page).toHaveURL(/\/auth\/login/, { timeout: 10000 });
      
      // Upewniamy się, że widzimy formularz logowania
      await expect(page.locator('h1:has-text("Zaloguj się")')).toBeVisible();
    });
  }

  test('Wygasły lub nieznany link zaproszenia daje wyjście do logowania', async ({ page }) => {
    // Token spoza bazy: strona publiczna nie może zostawić użytkownika
    // z samym komunikatem bez drogi dalej.
    await page.goto(`/zaproszenia/${'a'.repeat(64)}`);

    await expect(page.locator('h1')).toHaveText('Zaproszenie do drużyny');
    await expect(page.getByText('Ten link jest nieprawidłowy')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Przejdź do logowania' }),
    ).toHaveAttribute('href', '/auth/login');
  });

  test('Logowanie przekazuje next i e-mail zaproszenia do rejestracji', async ({ page }) => {
    const token = 'b'.repeat(64);
    await page.goto(
      `/auth/login?next=${encodeURIComponent(`/zaproszenia/${token}`)}&email=rodzic%40example.pl`,
    );

    const rejestracja = page.getByRole('link', { name: 'Zarejestruj się' });
    await expect(rejestracja).toHaveAttribute('href', /next=%2Fzaproszenia%2F/);
    await expect(rejestracja).toHaveAttribute('href', /email=rodzic%40example\.pl/);
  });
});