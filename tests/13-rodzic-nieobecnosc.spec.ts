import { expect, test, type Page } from '@playwright/test';
import { TEST_USER } from './helpers';
import { posprzatajDaneRodzica, przygotujDaneRodzica, type DaneRodzica } from './rodzic-dane';

/**
 * Ścieżka RODZICA — jedyna w aplikacji, w którą grają dwie role naraz.
 *
 * Scenariusz (wszystko przez UI, dane wejściowe z service-role):
 *   1. rodzic zgłasza nieobecność dziecka na przyszły trening,
 *   2. trener widzi zgłoszenie na pulpicie i akceptuje je,
 *   3. rodzic widzi decyzję w „Decyzje trenera” i plakietkę „nowe”,
 *   4. po wejściu w panel plakietka znika (tabela `panel_odczyty`).
 *
 * Do tej pory wszystkie 11 testów E2E dotyczyło trenera — czyli najkrótszej
 * ścieżki. Ta jest najbardziej wielopodmiotowa i najłatwiej ją zepsuć.
 */
test.describe('Rodzic: zgłoszenie nieobecności → decyzja trenera → powiadomienie', () => {
  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica();
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  async function zaloguj(page: Page, email: string, haslo: string) {
    await page.context().clearCookies();
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', haslo);
    await page.click('button[type="submit"]');
  }

  test('zgłoszenie rodzica trafia do trenera, decyzja wraca do rodzica', async ({ page }) => {
    // Błędy JS po stronie przeglądarki ląduje w logu testu — bez tego awaria
    // klienta wygląda jak „element nie istnieje”.
    page.on('pageerror', (blad) => console.log('PAGEERROR:', blad.message));
    // ── 1. Rodzic zgłasza nieobecność ───────────────────────────────────
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });
    await page.goto(`/rodzic/dziecko/${dane.zawodnikId}`);
    // Dev server kompiluje trasę na żądanie — czekamy, aż hydratacja się skończy,
    // inaczej klik w submit mógłby trafić w formularz jeszcze bez akcji Reacta.
    await page.waitForLoadState('networkidle');

    // Formularz zgłoszenia jest przy każdych zajęciach — celujemy w ten,
    // który wskazuje na trening z fixture (ukryte pole `treningId`).
    const kartaZajec = page
      .locator('details')
      .filter({ has: page.locator(`input[name="treningId"][value="${dane.treningId}"]`) })
      .first();

    await expect(kartaZajec.locator('summary')).toBeVisible({ timeout: 15000 });
    await kartaZajec.locator('summary').click();
    await kartaZajec.locator('select[name="powod"]').selectOption('choroba');
    await kartaZajec
      .locator('textarea[name="komentarz"]')
      .fill('E2E: gorączka, zostajemy w domu');
    await kartaZajec.getByRole('button', { name: 'Wyślij zgłoszenie' }).click({ timeout: 15000 });

    // Po zgłoszeniu serwer przerenderowuje stronę: formularz znika, a przy
    // zajęciach pojawia się plakietka statusu. Dlatego nie czekamy na `state.ok`
    // (komponent jest już odmontowany), tylko na stan faktycznie zapisany w bazie.
    const kartaPoZgloszeniu = page.locator('li').filter({ hasText: 'Boisko E2E' }).first();
    await expect(kartaPoZgloszeniu.getByText(/Nieobecność:\s*oczekuje/i)).toBeVisible({
      timeout: 30000,
    });

    // ── 2. Trener akceptuje zgłoszenie ─────────────────────────────────
    await zaloguj(page, TEST_USER.email, TEST_USER.password);
    await page.waitForURL(/dashboard/, { timeout: 20000 });

    const sekcja = page
      .locator('section')
      .filter({ hasText: 'Zgłoszenia nieobecności' })
      .first();
    await expect(sekcja).toBeVisible({ timeout: 15000 });

    const pozycja = sekcja.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(pozycja).toContainText('Choroba');
    await pozycja.getByRole('button', { name: 'Akceptuj' }).click();

    // Po decyzji pozycja znika z listy oczekujących (zostaje w „Ostatnio rozpatrzone”).
    await expect(pozycja.getByRole('button', { name: 'Akceptuj' })).toBeHidden({ timeout: 15000 });

    // ── 3. Rodzic widzi decyzję + plakietkę „nowe” ─────────────────────
    await zaloguj(page, dane.email, dane.haslo);
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    const decyzje = page.locator('section').filter({ hasText: 'Decyzje trenera' }).first();
    await expect(decyzje).toBeVisible({ timeout: 15000 });

    const decyzja = decyzje.locator('li').filter({ hasText: dane.nazwisko }).first();
    await expect(decyzja).toContainText('Zaakceptowano');

    // Plakietka licznika pokazuje liczbę decyzji po ostatnim odczycie panelu.
    const plakietka = page.getByRole('navigation', { name: 'Nawigacja rodzica' }).getByText(/\d+/);
    await expect(plakietka).toBeVisible();

    // ── 4. Odczyt panelu zeruje plakietkę ──────────────────────────────
    // OznaczOdczytane zapisuje znacznik w `panel_odczyty` (ok. 1,5 s po wejściu).
    await page.waitForTimeout(3000);
    await page.reload();
    await expect(
      page.getByRole('navigation', { name: 'Nawigacja rodzica' }).getByText(/\d+/),
    ).toBeHidden({ timeout: 15000 });

    // ── 5. Rodzic może się wylogować ───────────────────────────────────
    // Przycisk stoi w nagłówku jako sama ikona, więc nazwę bierze z
    // `aria-label` — szukamy po roli, nie po widocznym tekście.
    await page.getByRole('button', { name: /wyloguj się/i }).click();

    const dialogWylogowania = page.getByRole('dialog');
    await expect(dialogWylogowania).toBeVisible();
    await dialogWylogowania.getByRole('button', { name: /^wyloguj$/i }).click();

    await page.waitForURL(/auth\/login/, { timeout: 20000 });
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
