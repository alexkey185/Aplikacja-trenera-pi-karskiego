import { expect, test, type Page } from '@playwright/test';
import { posprzatajDaneRodzica, przygotujDaneRodzica, type DaneRodzica } from './rodzic-dane';

/**
 * Moduł rodzica na telefonie: dolna nawigacja i ekran ustawień konta.
 *
 * Do tej pory panel rodzica nie miał żadnej stałej nawigacji ani ustawień —
 * rodzic mógł tylko zgłosić nieobecność i się wylogować. Ten test pilnuje,
 * żeby po dodaniu obu rzeczy nadal dało się z nich korzystać jedną ręką:
 *   • dolny pasek jest widoczny, a pigułki z nagłówka schowane,
 *   • każda pozycja paska ma min. 44 px wysokości (WCAG 2.5.5),
 *   • strona nie przewija się w poziomie na 390 px,
 *   • `/rodzic/ustawienia` ma motyw, push, profil, hasło i wylogowanie,
 *   • karta powiadomień jest jedna (bez karty w karcie i bez powtórzonego opisu),
 *   • e-mail i rola to wiersze informacyjne, a „Zapisz profil” ma pełną szerokość,
 *   • przełącznik motywu działa też w tym module,
 *   • wylogowanie nadal kończy sesję.
 */
test.describe('Rodzic: dolna nawigacja i ustawienia', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica();
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  async function zalogujRodzica(page: Page) {
    await page.context().clearCookies();
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', dane.email);
    await page.fill('input[type="password"]', dane.haslo);
    await page.click('button[type="submit"]');
    await page.waitForURL(/rodzic/, { timeout: 20000 });
  }

  test('pasek dolny prowadzi do ustawień, a ustawienia mają wszystkie karty', async ({ page }) => {
    // Trzy przejścia + pierwsze kompilacje tras w trybie dev — 30 s domyślnego
    // limitu potrafi nie wystarczyć na zimnym serwerze.
    test.setTimeout(120_000);
    page.on('pageerror', (blad) => console.log('PAGEERROR:', blad.message));

    await zalogujRodzica(page);

    // Na telefonie pigułki z nagłówka są schowane — nawigacja jest na dole.
    await expect(page.locator('header nav')).toBeHidden();
    // Wylogowanie nie ma prawa stać w nagłówku `fixed` przy logo: na telefonie
    // zbierało przypadkowe dotknięcia. Zostało tylko w Ustawieniach.
    await expect(page.locator('header').getByRole('button', { name: 'Wyloguj się' })).toHaveCount(0);

    const dolna = page.getByRole('navigation', { name: 'Nawigacja rodzica (dolna)' });
    await expect(dolna).toBeVisible();

    for (const link of await dolna.locator('a').all()) {
      const ramka = await link.boundingBox();
      expect(ramka?.height ?? 0, 'cel dotyku dolnej nawigacji').toBeGreaterThanOrEqual(44);
    }

    // Pasek jest `fixed` — nie może rozpychać layoutu w poziomie.
    const szerokosc = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(szerokosc).toBeLessThanOrEqual(390);

    await dolna.getByRole('link', { name: 'Ustawienia' }).click();
    await page.waitForURL(/\/rodzic\/ustawienia$/, { timeout: 20000 });

    await expect(page.getByRole('heading', { name: 'Wygląd' })).toBeVisible();
    // Jedna karta „Powiadomienia” — `PushToggle` nie dorysowuje już własnego
    // nagłówka, więc drugi taki tytuł na ekranie oznacza powrót karty w karcie.
    await expect(page.getByRole('heading', { name: 'Powiadomienia' })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Powiadomienia', level: 2 })).toBeVisible();
    await expect(page.getByText(/Alerty o deklaracjach obecności/)).toBeVisible();

    await expect(page.locator('input[name="imie"]')).toHaveValue('Rodzic');
    // E-mail jest tylko do odczytu i nie udaje pola formularza.
    await expect(page.locator('main').locator('input[type="email"]')).toHaveCount(0);

    // „Zapisz profil” na całą szerokość karty — na telefonie ma być pod kciuk.
    const zapiszProfil = page.getByRole('button', { name: /zapisz profil/i });
    const ramkaZapisu = await zapiszProfil.boundingBox();
    expect(ramkaZapisu?.width ?? 0, 'szerokość przycisku zapisu profilu').toBeGreaterThan(250);

    await expect(page.getByRole('link', { name: /zmień hasło/i })).toHaveAttribute(
      'href',
      '/auth/update-password',
    );

    // Motyw jest wspólny dla całej aplikacji (ten sam ThemeProvider).
    await page.getByTestId('theme-option-light').click();
    await expect(page.locator('html')).toHaveClass(/light/);

    // Karta dziecka: kontakt do trenera i etykieta najbliższych zajęć.
    // E-mail trenera nie jest widoczny przez RLS — sekcja korzysta z klucza
    // service-role, więc ten krok sprawdza też, że zapytanie nie jest puste.
    await dolna.getByRole('link', { name: 'Panel' }).click();
    await page.waitForURL(/\/rodzic$/, { timeout: 20000 });

    await page.getByRole('link', { name: new RegExp(`Karta zawodnika Ala ${dane.nazwisko}`) }).click();
    await page.waitForURL(/\/rodzic\/dziecko\/\d+$/, { timeout: 20000 });

    await expect(page.getByText('Kontakt do trenera')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Napisz' })).toHaveAttribute('href', /^mailto:/);

    // Wylogowanie: pełny przycisk w treści `/rodzic/ustawienia` — w nagłówku
    // nie ma już ikony, więc `main` wystarcza za filtr.
    await page.goto('/rodzic/ustawienia');
    const wyloguj = page.getByRole('main').getByRole('button', { name: 'Wyloguj się' });
    await wyloguj.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /^wyloguj$/i }).click();

    await page.waitForURL(/auth\/login/, { timeout: 20000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
