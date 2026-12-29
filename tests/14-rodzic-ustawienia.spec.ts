import { expect, test, type Page } from '@playwright/test';
import { login, ustawSafeAreaDolna } from './helpers';
import { posprzatajDaneRodzica, przygotujDaneRodzica, type DaneRodzica } from './rodzic-dane';

/**
 * Moduł rodzica na telefonie: dolna nawigacja i ekran ustawień konta.
 *
 * Do tej pory panel rodzica nie miał żadnej stałej nawigacji ani ustawień —
 * rodzic mógł tylko zgłosić nieobecność i się wylogować. Ten test pilnuje,
 * żeby po dodaniu obu rzeczy nadal dało się z nich korzystać jedną ręką:
 *   • dolny pasek jest widoczny, a pigułki z nagłówka schowane,
 *   • każda pozycja paska ma 48 px wysokości (WCAG 2.5.5) i identyczną
 *     geometrię jak pasek trenera (62 px, szklana kapsuła na
 *     `bottom-[var(--nav-bottom)]`, czyli 22 px nad dolną krawędzią
 *     przy symulowanym Home Indicatorze 34 px),
 *   • strona nie przewija się w poziomie na 390 px,
 *   • `/rodzic/ustawienia` ma motyw, push, profil, hasło i wylogowanie,
 *   • karta powiadomień jest jedna (bez karty w karcie i bez powtórzonego opisu),
 *     a rodzic ma ten sam przełącznik push co trener (bez blokady roli —
 *     push dla rodzica jest odblokowany od 2026-12-25),
 *   • e-mail i rola to wiersze informacyjne, a „Zapisz profil” ma pełną szerokość,
 *   • przełącznik motywu działa też w tym module,
 *   • wylogowanie nadal kończy sesję.
 */
type PozycjaPaska = {
  wysokosc: number;
  ikona: number;
  ikonaWysokosc: number;
  etykieta: string;
  rozmiar: number;
  nowrap: string;
  touchAction: string;
  aktywna: boolean;
};

type MetrykiPaska = {
  pozycja: string;
  wysokosc: number;
  odstepOdDolu: number;
  x: number;
  szerokosc: number;
  promien: number;
  padding: number;
  border: number;
  tlo: string;
  alfaTla: number | null;
  blur: string;
  cien: string;
  paddingMain: number;
  pozycje: PozycjaPaska[];
};

async function zmierzPasek(
  page: Page,
  rola: 'rodzic' | 'trener',
): Promise<MetrykiPaska> {
  const nazwa = rola === 'rodzic' ? 'Nawigacja rodzica (dolna)' : 'Nawigacja (dolna)';
  const nav = page.getByRole('navigation', { name: nazwa });
  await expect(nav).toBeVisible();

  const kontener = await nav.evaluate((el) => {
    const styl = getComputedStyle(el);
    const ramka = el.getBoundingClientRect();
    const alfa = (kolor: string) => {
      const trafienie =
        kolor.match(/\/\s*([\d.]+)\)/) ?? kolor.match(/rgba\([^)]*,\s*([\d.]+)\)/);
      return trafienie ? Number(trafienie[1]) : null;
    };
    return {
      pozycja: styl.position,
      wysokosc: Math.round(ramka.height * 100) / 100,
      odstepOdDolu: Math.round((window.innerHeight - ramka.bottom) * 100) / 100,
      x: Math.round(ramka.left * 100) / 100,
      szerokosc: Math.round(ramka.width * 100) / 100,
      promien: parseFloat(styl.borderTopLeftRadius),
      padding: parseFloat(styl.paddingTop),
      border: parseFloat(styl.borderTopWidth),
      tlo: styl.backgroundColor,
      alfaTla: alfa(styl.backgroundColor),
      blur: styl.backdropFilter,
      cien: styl.boxShadow,
    };
  });

  // Cztery zakładki to linki, piąta pozycja to przycisk „Więcej” (arkusz
  // z Sezonem, Drużynami i Ustawieniami) — mierzymy jedne i drugie tak samo.
  const pozycje = await nav.locator('ul a, ul button').evaluateAll((elementy) =>
    elementy.map((el) => {
      const ramka = el.getBoundingClientRect();
      const ikona = el.querySelector('svg');
      const etykieta = el.querySelector('span');
      const ikonaRamka = ikona?.getBoundingClientRect();
      const stylEtykiety = etykieta ? getComputedStyle(etykieta) : null;
      return {
        wysokosc: Math.round(ramka.height * 100) / 100,
        ikona: Math.round((ikonaRamka?.width ?? 0) * 100) / 100,
        ikonaWysokosc: Math.round((ikonaRamka?.height ?? 0) * 100) / 100,
        etykieta: etykieta?.textContent?.trim() ?? '',
        rozmiar: stylEtykiety ? parseFloat(stylEtykiety.fontSize) : 0,
        nowrap: stylEtykiety?.whiteSpace ?? '',
        touchAction: getComputedStyle(el).touchAction,
        aktywna: el.getAttribute('aria-current') === 'page',
      };
    }),
  );

  const paddingMain = await page
    .locator('main')
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));

  return { ...kontener, paddingMain, pozycje };
}

function sprawdzPasek(
  metryki: MetrykiPaska,
  rola: 'rodzic' | 'trener',
  motyw: 'light' | 'dark',
  opis: string,
) {
  expect(metryki.pozycja, `${opis}: position`).toBe('fixed');
  expect(Math.round(metryki.wysokosc), `${opis}: wysokość paska`).toBe(62);
  // Szklana kapsuła stoi na `bottom-[var(--nav-bottom)]` = `max(0px, safe-area
  // - 12 px)`: przy symulowanym Home Indicatorze (34 px) schodzi 22 px od
  // krawędzi — 12 px niżej niż wcześniej, wciąż nad kreską gestów.
  expect(metryki.odstepOdDolu, `${opis}: nad systemową kreską`).toBeGreaterThanOrEqual(21);
  expect(metryki.odstepOdDolu, `${opis}: nad systemową kreską`).toBeLessThanOrEqual(23);
  expect(Math.abs(metryki.x - 12), `${opis}: margines boczny`).toBeLessThanOrEqual(1);
  expect(metryki.promien, `${opis}: pełne zaokrąglenie`).toBeGreaterThanOrEqual(
    metryki.wysokosc / 2 - 1,
  );
  expect(Math.round(metryki.padding), `${opis}: wewnętrzny padding`).toBe(6);
  expect(Math.round(metryki.border), `${opis}: ramka`).toBe(1);
  // Krycie tafli z tokenów `--nav-glass-bg`: 48% (ciemny) / 60% (jasny).
  expect(metryki.alfaTla, `${opis}: przezroczystość tła`).toBeCloseTo(
    motyw === 'light' ? 0.6 : 0.48,
    2,
  );
  expect(metryki.blur, `${opis}: rozmycie tła`).toContain('blur(20px)');
  expect(metryki.blur, `${opis}: saturacja tła`).toContain('saturate');
  expect(metryki.cien, `${opis}: cień`).not.toBe('none');
  // `8.5rem`/`5rem` + `var(--safe-bottom)`, bo kapsuła unosi się o safe area.
  expect(Math.round(metryki.paddingMain), `${opis}: padding <main>`).toBe(
    rola === 'rodzic' ? 80 + 34 : 136 + 34,
  );
  expect(metryki.pozycje, `${opis}: liczba pozycji`).toHaveLength(rola === 'rodzic' ? 3 : 5);
  for (const pozycja of metryki.pozycje) {
    expect(Math.round(pozycja.wysokosc), `${opis}: cel dotyku`).toBe(48);
    expect(Math.round(pozycja.ikona), `${opis}: szerokość ikony`).toBe(18);
    expect(Math.round(pozycja.ikonaWysokosc), `${opis}: wysokość ikony`).toBe(18);
    // Globalny limit czytelności podnosi `text-[10px]` do 12 px — tak samo
    // jak w pasku trenera.
    expect(Math.round(pozycja.rozmiar), `${opis}: rozmiar etykiety`).toBe(12);
    expect(pozycja.nowrap, `${opis}: etykieta bez łamania`).toBe('nowrap');
    expect(pozycja.touchAction, `${opis}: touch-action`).toBe('manipulation');
  }
  expect(metryki.pozycje.filter((pozycja) => pozycja.aktywna), `${opis}: aktywna pozycja`).toHaveLength(1);
}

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
      expect(Math.round(ramka?.height ?? 0), 'cel dotyku dolnej nawigacji').toBe(48);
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
    await expect(page.getByText(/Zmiany planu i przypomnienia o zajęciach/)).toBeVisible();
    // Rodzic nie ma już blokady pusha (push dla rodzica odblokowany 2026-12-25) —
    // stary komunikat „na koncie rodzica nie ma tu nic do włączania” nie może wrócić.
    await expect(page.getByText(/nie ma tu nic do włączania/)).toHaveCount(0);
    await expect(page.getByText(/Alerty o deklaracjach obecności/)).toHaveCount(0);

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

  test('oba panele: identyczna wysokość i pozycja paska przy krawędzi (safe area 34 px)', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    // Symulujemy Home Indicator iPhone'a: pasek schodzi 12 px w głąb strefy
    // bezpiecznej (`--nav-bottom`), więc leży bliżej dolnej krawędzi niż sam
    // inset, a padding <main> nie może rosnąć od env().
    await ustawSafeAreaDolna(page, 34);
    await page.waitForTimeout(50);
    const widoki = [
      { width: 360, height: 740 },
      { width: 390, height: 844 },
    ] as const;
    const trasy = {
      rodzic: ['/rodzic', '/rodzic/kalendarz'],
      trener: ['/kadra', '/dashboard'],
    } as const;

    for (const motyw of ['light', 'dark'] as const) {
      const zebrane: Record<'rodzic' | 'trener', Record<string, MetrykiPaska>> = {
        rodzic: {},
        trener: {},
      };

      await page.context().clearCookies();
      await zalogujRodzica(page);
      await page.goto('/rodzic/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const widok of widoki) {
        await page.setViewportSize(widok);
        for (const trasa of trasy.rodzic) {
          await page.goto(trasa);
          const opis = `rodzic ${motyw} ${widok.width}×${widok.height} ${trasa}`;
          const metryki = await zmierzPasek(page, 'rodzic');
          sprawdzPasek(metryki, 'rodzic', motyw, opis);
          zebrane.rodzic[`${motyw}:${widok.width}`] = metryki;
        }
      }

      await page.context().clearCookies();
      await login(page);
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      for (const widok of widoki) {
        await page.setViewportSize(widok);
        for (const trasa of trasy.trener) {
          await page.goto(trasa);
          const opis = `trener ${motyw} ${widok.width}×${widok.height} ${trasa}`;
          const metryki = await zmierzPasek(page, 'trener');
          sprawdzPasek(metryki, 'trener', motyw, opis);
          zebrane.trener[`${motyw}:${widok.width}`] = metryki;
        }
      }

      for (const widok of widoki) {
        const klucz = `${motyw}:${widok.width}`;
        const rodzic = zebrane.rodzic[klucz];
        const trener = zebrane.trener[klucz];
        expect(rodzic.wysokosc, `wysokość paska ${klucz}`).toBe(trener.wysokosc);
        expect(rodzic.odstepOdDolu, `pozycja paska ${klucz}`).toBe(trener.odstepOdDolu);
        expect(rodzic.x, `margines boczny ${klucz}`).toBe(trener.x);
        expect(rodzic.szerokosc, `szerokość paska ${klucz}`).toBe(trener.szerokosc);
        expect(rodzic.promien, `zaokrąglenie ${klucz}`).toBe(trener.promien);
        expect(rodzic.padding, `padding ${klucz}`).toBe(trener.padding);
        expect(rodzic.border, `ramka ${klucz}`).toBe(trener.border);
        expect(rodzic.tlo, `tło ${klucz}`).toBe(trener.tlo);
        expect(rodzic.blur, `blur ${klucz}`).toBe(trener.blur);
        expect(rodzic.cien, `cień ${klucz}`).toBe(trener.cien);
      }
    }
  });
});
