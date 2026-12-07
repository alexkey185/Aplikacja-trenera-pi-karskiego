import { expect, test } from '@playwright/test';
import {
  klientAdmin,
  posprzatajDaneRodzica,
  przygotujDaneRodzica,
  type DaneRodzica,
} from './rodzic-dane';

/**
 * Obecny / Nieobecny prosto z panelu rodzica.
 *
 * Rodzic zgłaszał nieobecność tylko z karty zawodnika (link → rozwijany
 * formularz). Panel ma teraz parę przycisków przy każdych najbliższych
 * zajęciach, więc ten test pilnuje trzech rzeczy:
 *   • oba przyciski są widoczne od razu, bez wchodzenia w kartę dziecka,
 *   • każdy ma min. 44 px wysokości (WCAG 2.5.5 — kliknięcie w biegu),
 *   • „Nieobecny” → powód wysyła zgłoszenie do bazy, a „Obecny” je cofa.
 *
 * Widok jest desktopowy nieprzypadkowo: przy 390 px dolna nawigacja zasłania
 * dolne 64 px strony i Playwright mógłby trafić w nią zamiast w przycisk.
 * Geometrię telefonu pilnują `11-responsywnosc` i `14-rodzic-ustawienia`.
 */
test.describe('Rodzic: obecny / nieobecny z listy najbliższych zajęć', () => {
  const miejsce = `Boisko szybkie ${Date.now()}`;
  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica({ miejsce });
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  test('zgłoszenie i cofnięcie nieobecności działają jednym kliknięciem', async ({ page }) => {
    test.setTimeout(120_000);
    page.on('pageerror', (blad) => console.log('PAGEERROR:', blad.message));
    const admin = klientAdmin();

    await page.context().clearCookies();
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', dane.email);
    await page.fill('input[type="password"]', dane.haslo);
    await page.click('button[type="submit"]');
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    // Karta naszych zajęć — po unikalnym miejscu, bo w drużynie zostają
    // wydarzenia z innych testów.
    const karta = page.locator('li').filter({ hasText: miejsce }).first();
    await expect(karta).toBeVisible({ timeout: 20000 });

    const grupa = karta.getByRole('group', { name: 'Obecność: Ala' });
    // `exact` jest konieczne: bez tego „Obecny” łapie też „Nieobecny”
    // (Playwright domyślnie dopasowuje nazwę zawieraniem).
    const obecny = grupa.getByRole('button', { name: 'Obecny', exact: true });
    const nieobecny = grupa.getByRole('button', { name: 'Nieobecny', exact: true });

    // Stan domyślny: brak zgłoszenia = dziecko będzie.
    await expect(obecny).toHaveAttribute('aria-pressed', 'true');
    await expect(nieobecny).toBeVisible();

    for (const przycisk of [obecny, nieobecny]) {
      const ramka = await przycisk.boundingBox();
      expect(ramka?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // ── Nieobecny: klik w przycisk odsłania powody, klik w powód wysyła ──
    await nieobecny.click();
    await grupa.getByRole('button', { name: 'Choroba' }).click();

    await expect(grupa.getByText('Nieobecność zgłoszona')).toBeVisible({ timeout: 30000 });

    // UI mówi „zgłoszona”, więc wiersz musi istnieć w bazie.
    await expect
      .poll(
        async () => {
          const { data } = await admin
            .from('zgloszenia_nieobecnosci')
            .select('status')
            .eq('trening_id', dane.treningId)
            .eq('zawodnik_id', dane.zawodnikId);
          return data?.map((wpis) => wpis.status) ?? [];
        },
        { timeout: 15000 },
      )
      .toEqual(['zgloszone']);

    // ── Obecny: ten sam przycisk cofa zgłoszenie ────────────────────────
    await obecny.click();

    await expect(grupa.getByText('Nieobecność zgłoszona')).toBeHidden({ timeout: 30000 });
    await expect(grupa.getByRole('button', { name: 'Nieobecny', exact: true })).toBeVisible({
      timeout: 30000,
    });

    await expect
      .poll(
        async () => {
          const { data } = await admin
            .from('zgloszenia_nieobecnosci')
            .select('id')
            .eq('trening_id', dane.treningId);
          return data?.length ?? 0;
        },
        { timeout: 15000 },
      )
      .toBe(0);
  });
});
