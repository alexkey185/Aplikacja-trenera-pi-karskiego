import { expect, test } from '@playwright/test';
import {
  dodajZawodnika,
  login,
  otworzModalDniaZKalendarza,
  waitForPage,
  zapewnijWydarzenieDzis,
} from './helpers';

/**
 * Regresje z audytu Android/PWA (Pixel 7):
 *  • systemowy „wstecz” zamyka modal, zamiast wracać na poprzednią trasę,
 *  • X usuwa wpis historii, więc kolejne „wstecz” nie zatrzymuje się na
 *    martwym kroku `/kalendarz` bez modala,
 *  • na telefonie tekst pomocniczy nie spada poniżej 12 px,
 *  • legenda kalendarza (filtr drużyn) ma cele dotykowe min. 44 px.
 */
test.describe('Android — modal i czytelność', () => {
  // Baza testowa rośnie z każdym uruchomieniem; `zapewnijWydarzenieDzis`
  // może czekać na odrzucenie zajętego slotu, więc sam setup bywa dłuższy niż
  // domyślne 30 s. To nie wpływa na czas przejścia, tylko zdejmuje limit.
  test.describe.configure({ timeout: 90_000 });

  test.use({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });

  test.beforeEach(async ({ page }) => {
    await login(page);
    await zapewnijWydarzenieDzis(page);
    await page.goto('/kalendarz');
    await waitForPage(page);
  });

  test('systemowy wstecz zamyka modal dnia i zostaje w kalendarzu', async ({ page }) => {
    const otwarte = await otworzModalDniaZKalendarza(page);
    test.skip(!otwarte, 'Brak wydarzenia w wybranym dniu — nie ma czego otworzyć.');

    const modal = page.getByRole('dialog').filter({ hasText: 'Zaplanowane wydarzenia' });
    await expect(modal).toBeVisible();

    // Efekt historii startuje po pierwszym malowaniu. W realnym użyciu trener
    // nie zdąży nacisnąć „wstecz” w tej samej klatce, ale test musi poczekać
    // na wpis, inaczej mierzy wyścig, a nie zachowanie modala.
    await expect
      .poll(() =>
        page.evaluate(() =>
          Boolean(
            (history.state as Record<string, unknown> | null)?.__talentWarstwa,
          ),
        ),
      )
      .toBe(true);

    await page.evaluate(() => history.back());

    await expect(modal).toHaveCount(0, { timeout: 5000 });
    await expect(page).toHaveURL(/\/kalendarz$/);
    // Na telefonie `h1` jest ukryty (nagłówek kompaktowy), więc obecność
    // kalendarza sprawdzamy po sekcji siatki, nie po tytule.
    await expect(page.locator('section[aria-label="Kalendarz miesiąca"]')).toBeVisible();
  });

  test('link „Dodaj wydarzenie” z modala nie jest cofany przez cleanup historii', async ({
    page,
  }) => {
    const otwarte = await otworzModalDniaZKalendarza(page);
    test.skip(!otwarte, 'Brak wydarzenia w wybranym dniu — nie ma czego otworzyć.');

    const modal = page.getByRole('dialog').filter({ hasText: 'Zaplanowane wydarzenia' });
    await modal.getByRole('link', { name: /Dodaj wydarzenie/ }).click();

    await expect(page).toHaveURL(/\/kalendarz\/nowy/, { timeout: 10000 });
    await expect(page.getByText('Nowe wydarzenie').first()).toBeVisible();
  });

  test('X usuwa wpis historii — kolejne wstecz nie zatrzymuje się na kalendarzu', async ({ page }) => {
    const otwarte = await otworzModalDniaZKalendarza(page);
    test.skip(!otwarte, 'Brak wydarzenia w wybranym dniu — nie ma czego otworzyć.');

    const modal = page.getByRole('dialog').filter({ hasText: 'Zaplanowane wydarzenia' });
    await expect(modal).toBeVisible();

    await page.getByRole('button', { name: 'Zamknij okno wydarzeń' }).click();
    await expect(modal).toHaveCount(0);

    // `history.back()` po X musi wyjść z kalendarza, a nie wrócić do tego
    // samego URL-a z martwym wpisem po modalu.
    await page.waitForTimeout(200);
    await page.evaluate(() => history.back());
    await expect
      .poll(() => new URL(page.url()).pathname, { timeout: 5000 })
      .not.toBe('/kalendarz');
  });

  test('tekst pomocniczy na statystykach ma min. 12 px', async ({ page }) => {
    await page.goto('/statystyki');
    await waitForPage(page);

    const zaMaly = await page.evaluate(() => {
      const wynik: string[] = [];
      const korzen = document.querySelector('main') ?? document.body;

      for (const el of korzen.querySelectorAll<HTMLElement>('*')) {
        // Pomijamy elementy bez własnego tekstu i warstwy, które nie są
        // czytane wzrokiem (SVG, skrypty, ukryte).
        if (!el.firstChild || el.firstChild.nodeType !== Node.TEXT_NODE) continue;
        const tekst = el.textContent?.trim();
        if (!tekst) continue;
        if (el.closest('script, style, svg, [aria-hidden="true"]')) continue;
        if (el.offsetParent === null) continue;

        const rozmiar = Number.parseFloat(getComputedStyle(el).fontSize);
        if (rozmiar < 12) wynik.push(`${el.tagName}.${el.className}: ${rozmiar}px (${tekst.slice(0, 24)})`);
      }

      return wynik;
    });

    expect(zaMaly, `Fragmenty poniżej 12 px:\n${zaMaly.join('\n')}`).toHaveLength(0);
  });

  test('obecność zapisana bez internetu czeka w kolejce i wysyła się po powrocie', async ({
    page,
    context,
  }) => {
    // Czysta baza może wymagać dołożenia zawodnika (helper próbuje kilka
    // numerów, aż trafi wolny), a sam scenariusz ma jeszcze przejście offline.
    test.setTimeout(90_000);

    const otwarte = await otworzModalDniaZKalendarza(page);
    test.skip(!otwarte, 'Brak wydarzenia w wybranym dniu — nie ma czego otworzyć.');

    await page.locator('a[href*="/obecnosc"]').first().click();
    await page.waitForURL(/\/obecnosc/, { timeout: 10000 });

    let przycisk = page.locator('button[title="Obecny"]').first();
    if ((await przycisk.count()) === 0) {
      // Czysta baza testowa nie ma kadry — bez zawodnika nie ma czego
      // odhaczyć. Dodajemy jednego i wracamy na tę samą listę obecności.
      const adresObecnosci = page.url();
      await dodajZawodnika(page);
      await page.goto(adresObecnosci);
      await waitForPage(page);
      przycisk = page.locator('button[title="Obecny"]').first();
    }

    await context.setOffline(true);
    await przycisk.click();

    await expect(page.getByRole('status').filter({ hasText: 'Brak internetu' })).toBeVisible({
      timeout: 5000,
    });

    const klucz = 'talent-outbox-obecnosc-v1';
    await expect
      .poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]').length, klucz))
      .toBeGreaterThan(0);

    await context.setOffline(false);

    await expect
      .poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]').length, klucz), {
        timeout: 15000,
      })
      .toBe(0);
  });

  test('filtr drużyn w kalendarzu ma cele dotykowe min. 44 px', async ({ page }) => {
    // Legenda pojawia się, gdy w miesiącu są wydarzenia co najmniej dwóch drużyn.
    // W bazie testowej może być tylko jedna — wtedy nie ma czego mierzyć.
    const przyciski = page.locator('section[aria-label="Kalendarz miesiąca"] button[aria-pressed]');
    const liczba = await przyciski.count();
    test.skip(liczba === 0, 'Brak filtra drużyn w tym miesiącu.');

    for (let i = 0; i < liczba; i += 1) {
      const box = await przyciski.nth(i).boundingBox();
      expect(box, `Przycisk filtra ${i} nie ma layoutu`).not.toBeNull();
      expect(box!.height, `Przycisk filtra ${i}`).toBeGreaterThanOrEqual(44);
    }
  });
});
