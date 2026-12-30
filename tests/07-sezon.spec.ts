import { test, expect, type Page } from '@playwright/test';
import {
  dodajWydarzenie,
  login,
  slotTestowy,
  unikalnaDataPrzyszla,
  waitForPage,
} from './helpers';

/**
 * `/sezon` otwiera się na jednym miesiącu (bieżącym albo najbliższym z meczami),
 * a testy tworzą wydarzenia w losowych miesiącach 2030+ — bez tego nowy wiersz
 * byłby schowany za kilkoma kliknięciami `›`. Dlatego po wejściu na ekran
 * (i po każdym przeładowaniu, bo stan wraca do miesiąca domyślnego) włączamy
 * tryb „Wszystkie”.
 */
async function pokazWszystkieMecze(page: Page) {
  const wszystkie = page.getByRole('button', { name: 'Wszystkie' });

  // Przy jednym miesiącu w sezonie przycisk jest ukryty — wtedy i tak widać wszystko.
  if ((await wszystkie.count()) === 0) return;

  await wszystkie.click();
  await expect(wszystkie).toHaveAttribute('aria-pressed', 'true');
}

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
    await pokazWszystkieMecze(page);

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
    await pokazWszystkieMecze(page);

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
    await pokazWszystkieMecze(page);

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
      await pokazWszystkieMecze(page);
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

  test('karta bilansu bez „Skuteczności”, a pasek miesięcy przełącza tryb Wszystkie', async ({
    page,
  }) => {
    await page.goto('/sezon');
    await waitForPage(page);

    // Karta bilansu całego sezonu: „BILANS · X meczów” z poprawną odmianą.
    const bilans = page.getByRole('region', { name: 'Bilans sezonu' });
    await expect(bilans).toBeVisible();
    await expect(bilans).toContainText(/Bilans · \d+ (mecz|mecze|meczów)/i);
    // „Skuteczność XX%” zniknęła z ekranu razem ze starą kartą.
    await expect(page.getByText('Skuteczność')).toHaveCount(0);

    // Pasek miesięcy (Wariant C) ma obie strzałki i przełącznik „Wszystkie”.
    const pasek = page.getByRole('region', { name: 'Miesiąc sezonu' });
    await expect(pasek.getByRole('button', { name: 'Poprzedni miesiąc' })).toBeVisible();
    await expect(pasek.getByRole('button', { name: 'Następny miesiąc' })).toBeVisible();

    await pokazWszystkieMecze(page);
    await expect(pasek).toContainText('Cały sezon');
  });
});
