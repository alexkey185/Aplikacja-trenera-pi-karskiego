import { test, expect } from '@playwright/test';
import {
  dodajWydarzenie,
  login,
  slotTestowy,
  unikalnaDataPrzyszla,
  waitForPage,
} from './helpers';

/**
 * Lista sezonu pokazuje pełną parę, a nie tylko nazwę rywala.
 *
 * Wiersz miał wcześniej sam „Raków Częstochowa” z plakietką D/W, więc nie dało
 * się odczytać, kto jest gospodarzem. Teraz etykieta wiersza (`aria-label`)
 * brzmi „gospodarz vs gość” — mecz u siebie stawia naszą drużynę po lewej,
 * wyjazd po prawej.
 */
test.describe('Sezon', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('gospodarz jest po lewej, a nasza drużyna zmienia stronę zależnie od wyjazdu', async ({
    page,
  }) => {
    // Znacznik czasu w nazwach rywali: w bazie zostają mecze z poprzednich
    // uruchomień i bez niego selektory trafiłyby w cudzy wiersz.
    const znacznik = Date.now();
    const rywalUSiebie = `Dom ${znacznik}`;
    const rywalNaWyjezdzie = `Wyjazd ${znacznik}`;

    const dodanyUSiebie = await dodajWydarzenie(page, {
      data: unikalnaDataPrzyszla(),
      slot: slotTestowy(),
      miejsce: `Boisko ${znacznik}`,
      typ: 'Mecz',
      przeciwnik: rywalUSiebie,
    });
    expect(dodanyUSiebie).toBe(true);

    const dodanyNaWyjezdzie = await dodajWydarzenie(page, {
      data: unikalnaDataPrzyszla(),
      slot: slotTestowy(),
      miejsce: `Boisko ${znacznik}b`,
      typ: 'Mecz',
      przeciwnik: rywalNaWyjezdzie,
      wyjazd: true,
    });
    expect(dodanyNaWyjezdzie).toBe(true);

    await page.goto('/sezon');
    await waitForPage(page);

    // U siebie: „<nasza drużyna> vs rywal” — rywal na końcu.
    const etykietaUSiebie = await page
      .locator(`[aria-label$=" vs ${rywalUSiebie}"]`)
      .first()
      .getAttribute('aria-label');
    // Na wyjeździe: „rywal vs <nasza drużyna>” — rywal na początku.
    const etykietaNaWyjezdzie = await page
      .locator(`[aria-label^="${rywalNaWyjezdzie} vs "]`)
      .first()
      .getAttribute('aria-label');

    expect(etykietaUSiebie, 'brak wiersza meczu u siebie').toBeTruthy();
    expect(etykietaNaWyjezdzie, 'brak wiersza meczu na wyjeździe').toBeTruthy();

    // Po obu stronach „vs” stoi ta sama drużyna — dowód, że podmieniamy tylko
    // kolejność, a nie gubimy nazwy.
    const naszaZUSiebie = etykietaUSiebie!.replace(` vs ${rywalUSiebie}`, '');
    const naszaZWyjazdu = etykietaNaWyjezdzie!.replace(`${rywalNaWyjezdzie} vs `, '');

    expect(naszaZUSiebie.length).toBeGreaterThan(0);
    expect(naszaZUSiebie).toBe(naszaZWyjazdu);
  });

  test('pola wyniku nie pokazują natywnych spinneów (te „scrolle” przy cyfrze)', async ({
    page,
  }) => {
    const dodany = await dodajWydarzenie(page, {
      data: unikalnaDataPrzyszla(),
      slot: slotTestowy(),
      miejsce: `Boisko ${Date.now()}`,
      typ: 'Mecz',
      przeciwnik: `Spin ${Date.now()}`,
    });
    expect(dodany).toBe(true);

    await page.goto('/sezon');
    await waitForPage(page);

    await page.locator('button[title="Kliknij, aby edytować wynik"]').first().click();

    const poleGospodarzy = page.getByLabel(/Wynik gospodarzy/).first();
    const poleGosci = page.getByLabel(/Wynik gości/).first();
    await expect(poleGospodarzy).toBeVisible();
    await expect(poleGosci).toBeVisible();

    // Chromium trzyma strzałki w pseudo-elemencie pola number. Reguła
    // z app/globals.css nadpisuje `appearance` — Chromium raportuje tu
    // `textfield` (wartość z reguły samego pola), inne silniki `none`.
    // Każda z tych wartości znaczy „bez strzałek”, `auto` — że zostały.
    const appearance = await poleGospodarzy.evaluate((el) => {
      const styl = window.getComputedStyle(el, '::-webkit-inner-spin-button');
      return styl.appearance;
    });

    expect(['none', 'textfield']).toContain(appearance);
  });
});
