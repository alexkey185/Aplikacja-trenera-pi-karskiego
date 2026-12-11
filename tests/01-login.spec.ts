import { test, expect } from '@playwright/test';
import { TEST_USER } from './helpers';

test.describe('Logowanie', () => {
  test('błędne dane logowania pokazują błąd', async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'zle@nie.ma');
    await page.fill('input[type="password"]', 'ZleHaslo123!');
    await page.click('button[type="submit"]');

    // Błąd logowania jest dziś pokazywany jako toast (sonner), a nie jako
    // element z role="alert" — dlatego szukamy po treści komunikatu.
    await expect(page.getByText('Nieprawidłowy e-mail lub hasło.')).toBeVisible({
      timeout: 20000,
    });

    // Regresja z iPhone PWA: po błędzie przycisk musi wrócić do „Zaloguj się”.
    // Wcześniej wyjątek w obsłudze logowania kończył funkcję przed zdjęciem
    // stanu ładowania i formularz wisiał na „Logowanie...” do przeładowania.
    await expect(page.getByRole('button', { name: 'Zaloguj się' })).toBeEnabled({
      timeout: 10000,
    });
  });

  test('poprawne logowanie przenosi na dashboard', async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', TEST_USER.email);
    await page.fill('input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"]');

    await page.waitForURL(/(dashboard|druzyny\/nowa)/, { timeout: 20000 });
    
    if (page.url().includes('/dashboard')) {
      // Pulpit nie ma <h1> — pierwszą sekcją jest karta powitania trenera.
      await expect(page.locator('section[aria-label="Powitanie"]')).toBeVisible({
        timeout: 10000,
      });
      // Powitanie jest personalne, gdy konto ma imię w metadanych
      // („Cześć, Adam!”), a bez niego wraca do „Cześć trenerze!” — test
      // akceptuje oba warianty, bo konto testowe może mieć dowolne metadane.
      await expect(page.getByText(/Cześć(, \S+)?( trenerze)?!/).first()).toBeVisible();
    }
  });
});