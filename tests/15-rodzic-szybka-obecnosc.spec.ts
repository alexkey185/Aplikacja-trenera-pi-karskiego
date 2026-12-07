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
 * Panel ma parę przycisków przy każdych najbliższych zajęciach, więc ten test
 * pilnuje czterech rzeczy:
 *   • start jest **neutralny** — żaden przycisk nie jest zaznaczony, dopóki
 *     rodzic sam nie odpowie,
 *   • każdy przycisk ma min. 44 px wysokości (WCAG 2.5.5 — kliknięcie w biegu),
 *   • „Nieobecny” → powód zapisuje deklarację `nieobecny` wraz z powodem,
 *   • „Obecny” nadpisuje ją na `obecny`, a drugi klik wraca do stanu neutralnego.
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

  test('deklaracja obecności i nieobecności działają jednym kliknięciem', async ({ page }) => {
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

    // ── Stan domyślny: neutralny, bez odpowiedzi ────────────────────────
    await expect(obecny).toHaveAttribute('aria-pressed', 'false');
    await expect(nieobecny).toHaveAttribute('aria-pressed', 'false');

    for (const przycisk of [obecny, nieobecny]) {
      const ramka = await przycisk.boundingBox();
      expect(ramka?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // ── Nieobecny: klik w przycisk odsłania powody, klik w powód zapisuje ──
    await nieobecny.click();
    await grupa.getByRole('button', { name: 'Choroba' }).click();

    await expect(grupa.getByText('Nieobecność zgłoszona')).toBeVisible({ timeout: 30000 });

    // UI mówi „zgłoszona”, więc wiersz musi istnieć w bazie.
    await expect
      .poll(
        async () => {
          const { data } = await admin
            .from('deklaracje_obecnosci')
            .select('status, powod')
            .eq('trening_id', dane.treningId)
            .eq('zawodnik_id', dane.zawodnikId);
          return data ?? [];
        },
        { timeout: 15000 },
      )
      .toEqual([{ status: 'nieobecny', powod: 'choroba' }]);

    // ── Obecny: ten sam wiersz zmienia status i gubi powód ───────────────
    await obecny.click();

    await expect(grupa.getByText('Nieobecność zgłoszona')).toBeHidden({ timeout: 30000 });
    await expect(obecny).toHaveAttribute('aria-pressed', 'true');

    await expect
      .poll(
        async () => {
          const { data } = await admin
            .from('deklaracje_obecnosci')
            .select('status, powod')
            .eq('trening_id', dane.treningId)
            .eq('zawodnik_id', dane.zawodnikId);
          return data ?? [];
        },
        { timeout: 15000 },
      )
      .toEqual([{ status: 'obecny', powod: null }]);

    // ── Drugi klik w „Obecny” = wycofanie odpowiedzi (stan neutralny) ────
    await obecny.click();

    await expect(obecny).toHaveAttribute('aria-pressed', 'false', { timeout: 30000 });
    await expect
      .poll(
        async () => {
          const { data } = await admin
            .from('deklaracje_obecnosci')
            .select('id')
            .eq('trening_id', dane.treningId)
            .eq('zawodnik_id', dane.zawodnikId);
          return data?.length ?? 0;
        },
        { timeout: 15000 },
      )
      .toBe(0);
  });
});
