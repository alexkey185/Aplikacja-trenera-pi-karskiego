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
  });

  test('poprawne logowanie przenosi na dashboard', async ({ page }) => {
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', TEST_USER.email);
    await page.fill('input[type="password"]', TEST_USER.password);
    await page.click('button[type="submit"]');

    await page.waitForURL(/(dashboard|druzyny\/nowa)/, { timeout: 20000 });
    
    if (page.url().includes('/dashboard')) {
      // Dashboard nie ma <h1> — sekcję „na dziś” opisuje akapit „Dzisiaj”.
      await expect(
        page.getByText('Dzisiaj', { exact: true }).first()
      ).toBeVisible({ timeout: 10000 });
    }
  });
});