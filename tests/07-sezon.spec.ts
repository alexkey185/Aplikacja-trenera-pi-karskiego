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

  test('pole wyniku przyjmuje maksymalnie 2 cyfry i nie ma natywnych spinneów', async ({
    page,
  }) => {
    const znacznik = Date.now();
    const rywal = `Cyfry ${znacznik}`;

    const dodany = await dodajWydarzenie(page, {
      data: unikalnaDataPrzyszla(),
      slot: slotTestowy(),
      miejsce: `Boisko ${znacznik}`,
      typ: 'Mecz',
      przeciwnik: rywal,
    });
    expect(dodany).toBe(true);

    await page.goto('/sezon');
    await waitForPage(page);

    const wiersz = page.getByRole('group', { name: new RegExp(` vs ${rywal}$`) }).first();
    await wiersz.getByRole('button', { name: 'Wpisz wynik' }).click();

    const poleGospodarzy = wiersz.getByLabel(/Wynik gospodarzy/);
    await expect(poleGospodarzy).toBeVisible();

    // Pole jest tekstowe z `inputMode="numeric"` — Chromium nie rysuje przy nim
    // strzałek góra/dół (te żyją w pseudo-elemencie `input[type=number]`), a na
    // telefonie otwiera się klawiatura cyfr.
    await expect(poleGospodarzy).toHaveAttribute('type', 'text');
    await expect(poleGospodarzy).toHaveAttribute('inputmode', 'numeric');
    await expect(poleGospodarzy).toHaveAttribute('maxlength', '2');

    // Trzecia cyfra i wiodące zero są odcinane w locie.
    await poleGospodarzy.fill('123');
    await expect(poleGospodarzy).toHaveValue('12');

    await poleGospodarzy.fill('07');
    await expect(poleGospodarzy).toHaveValue('7');

    await poleGospodarzy.fill('a');
    await expect(poleGospodarzy).toHaveValue('');
  });

  test('wynik czytamy z naszej strony: wygrany wyjazd jest zielony, przegrany dom czerwony', async ({
    page,
  }) => {
    const znacznik = Date.now();
    const rywalWyjazd = `Wygraj ${znacznik}`;
    const rywalDom = `Przegraj ${znacznik}`;

    // Wyjazd: gospodarzem jest rywal, więc 1:3 to NASZE trzy gole.
    expect(
      await dodajWydarzenie(page, {
        data: unikalnaDataPrzyszla(),
        slot: slotTestowy(),
        miejsce: `Boisko ${znacznik}a`,
        typ: 'Mecz',
        przeciwnik: rywalWyjazd,
        wyjazd: true,
      }),
    ).toBe(true);

    expect(
      await dodajWydarzenie(page, {
        data: unikalnaDataPrzyszla(),
        slot: slotTestowy(),
        miejsce: `Boisko ${znacznik}b`,
        typ: 'Mecz',
        przeciwnik: rywalDom,
      }),
    ).toBe(true);

    await page.goto('/sezon');
    await waitForPage(page);

    async function wpiszWynik(rywal: RegExp, gosp: string, gosc: string) {
      const wiersz = page.getByRole('group', { name: rywal }).first();
      await wiersz.getByRole('button', { name: 'Wpisz wynik' }).click();
      await wiersz.getByLabel(/Wynik gospodarzy/).fill(gosp);
      await wiersz.getByLabel(/Wynik gości/).fill(gosc);
      await wiersz.getByRole('button', { name: 'Zapisz wynik' }).click();

      // Zapis to server action + revalidate — odświeżamy, żeby sprawdzić stan
      // z bazy, a nie z pamięci klienta.
      await page.reload();
      await waitForPage(page);
    }

    await wpiszWynik(new RegExp(`^${rywalWyjazd} vs `), '1', '3');

    const wyjazd = page.getByRole('group', { name: new RegExp(`^${rywalWyjazd} vs `) }).first();
    const wynikWyjazdu = wyjazd.getByRole('button', { name: /zwycięstwo/ });
    await expect(wynikWyjazdu).toBeVisible({ timeout: 15000 });
    await expect(wynikWyjazdu).toHaveClass(/text-ok/);

    await wpiszWynik(new RegExp(` vs ${rywalDom}$`), '0', '2');

    const dom = page.getByRole('group', { name: new RegExp(` vs ${rywalDom}$`) }).first();
    const wynikDomu = dom.getByRole('button', { name: /porażka/ });
    await expect(wynikDomu).toBeVisible({ timeout: 15000 });
    await expect(wynikDomu).toHaveClass(/text-danger/);
  });
});
