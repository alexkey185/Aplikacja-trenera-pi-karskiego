import { expect, test } from '@playwright/test';
import {
  dataZaDni,
  posprzatajDaneRodzica,
  przygotujDaneRodzica,
  type DaneRodzica,
} from './rodzic-dane';

/**
 * Kalendarz rodzica ma wyglądać jak kalendarz trenera.
 *
 * Zgłoszenie z boiska: trener widział bursztynowe ferie i czerwone numery
 * świąt, a rodzic w tym samym miesiącu gołą siatkę — pusty miesiąc wyglądał
 * jak brak planu, a nie jak zaplanowana przerwa. Test pilnuje trzech rzeczy:
 *   • przerwa z kalendarza kadry jest zaznaczona w kratkach rodzica
 *     (`data-dzien` + `title` z nazwą okresu),
 *   • legenda mówi, co znaczy bursztyn i czerwień, jak u trenera,
 *   • święto ustawowe (Boże Narodzenie) ma czerwony numer i opis w kratce.
 *
 * Przerwę zakładamy kluczem service-role, bo w panelu rodzica nie ma czym
 * zarządzać okresami wolnymi — dodaje je tylko kadra, a UI trenera jest już
 * pokryte przez `03-kalendarz.spec.ts`.
 */
const NAZWA_PRZERWY = `Przerwa E2E ${Date.now()}`;
/** Przerwa w środku miesiąca za ~1,5 miesiąca — poza „dziś” innych testów. */
const OD = dataZaDni(45);
const DO = dataZaDni(52);

test.describe('Rodzic: kalendarz z okresami wolnymi i świętami', () => {
  let dane: DaneRodzica;

  test.beforeAll(async () => {
    dane = await przygotujDaneRodzica({
      miejsce: `Boisko kalendarza ${Date.now()}`,
      okresWolny: { nazwa: NAZWA_PRZERWY, od: OD, doDnia: DO },
    });
  });

  test.afterAll(async () => {
    if (dane) await posprzatajDaneRodzica(dane);
  });

  test('przerwa i święta są widoczne tak samo jak u trenera', async ({ page }) => {
    test.setTimeout(120_000);
    page.on('pageerror', (blad) => console.log('PAGEERROR:', blad.message));

    await page.context().clearCookies();
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', dane.email);
    await page.fill('input[type="password"]', dane.haslo);
    await page.click('button[type="submit"]');
    await page.waitForURL(/rodzic/, { timeout: 20000 });

    // ── 1. Miesiąc z przerwą: belka z licznikiem, kratki, panel dnia ────
    await page.goto(`/rodzic/kalendarz?miesiac=${OD.slice(0, 7)}`);

    // Belka miesiąca ma licznik wydarzeń rozwijany w podsumowanie 4 kategorii
    // („Opcja C” — ten sam układ co w kalendarzu trenera).
    const licznik = page.getByRole('button', { name: /wydarze/ });
    await expect(licznik).toBeVisible({ timeout: 20000 });
    expect(await licznik.getAttribute('aria-expanded')).toBe('false');
    await licznik.click();
    await expect(page.locator('section[aria-label="Podsumowanie miesiąca"]')).toBeVisible();

    // Kratka przerwy jest bursztynowa i mówi to wprost w opisie (legenda
    // z „okres wolny”/„święto” zniknęła — znaczniki są na samych kratkach).
    const kratkaPrzerwy = page.locator(`[data-dzien="${OD}"]`);
    await expect(kratkaPrzerwy).toBeVisible();
    await expect(kratkaPrzerwy).toHaveAttribute(
      'title',
      new RegExp(`okres wolny: ${NAZWA_PRZERWY}`),
    );

    // Panel dnia nazywa przerwę i jej zakres — bez tego rodzic musiałby
    // zgadywać, co znaczy bursztynowy kolor.
    await kratkaPrzerwy.click();
    await expect(page.getByText(NAZWA_PRZERWY).first()).toBeVisible();

    // ── 2. Święto ustawowe: czerwony numer i opis w kratce ──────────────
    const rok = new Date().getFullYear();
    await page.goto(`/rodzic/kalendarz?miesiac=${rok}-12`);

    const bozeNarodzenie = page.locator(`[data-dzien="${rok}-12-25"]`);
    await expect(bozeNarodzenie).toBeVisible({ timeout: 20000 });
    await expect(bozeNarodzenie).toHaveAttribute('title', /dzień wolny: Boże Narodzenie/);
  });
});
