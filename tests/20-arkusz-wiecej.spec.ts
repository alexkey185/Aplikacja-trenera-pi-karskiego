import { test, expect, type Page } from '@playwright/test';
import { login, waitForPage } from './helpers';

/**
 * Arkusz „Więcej” — regresja krytycznego błędu z telefonu.
 *
 * Zgłoszenie: po otwarciu arkusza (Sezon, Drużyny, Klub, Ustawienia) aplikacja
 * nie reagowała na żadną pozycję, a ostatnia była przycięta na dolnej krawędzi
 * ekranu.
 *
 * Przyczyna: arkusz jest w portalu do `document.body`, ale w drzewie REACTA
 * zostaje dzieckiem `<nav>` kapsuły — `onClick`/`onPointerDown` kapsuły
 * dostawały więc jego zdarzenia i `trafienieWRamkeKapsuly()` klikało
 * „najbliższą” zakładkę kapsuły (dla tapnięcia w środek ekranu był to
 * Kalendarz). Nawigacja szła na złą trasę, a gdy najbliższą była bieżąca
 * zakładka, nie działo się nic.
 *
 * Test pilnuje kompletu: każda pozycja jest w całości widoczna, trafia w nią
 * `elementFromPoint` (żaden overlay jej nie zasłania), tapnięcie prowadzi na
 * właściwą trasę i zamyka arkusz, a „×” i tło też zamykają.
 */

type Trafienie = {
  wArkuszu: boolean;
  tag: string | null;
  href: string | null;
};

async function trafienieW(page: Page, x: number, y: number): Promise<Trafienie> {
  return page.evaluate(
    ([px, py]) => {
      const el = document.elementFromPoint(px, py);
      return {
        wArkuszu: Boolean(el?.closest('[data-testid="arkusz-wiecej"]')),
        tag: el?.tagName ?? null,
        href: el?.closest('a')?.getAttribute('href') ?? null,
      };
    },
    [x, y] as [number, number],
  );
}

async function otworzArkusz(page: Page) {
  const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });
  await dolna.getByRole('button', { name: 'Więcej' }).click();
  const arkusz = page.getByRole('dialog', { name: 'Więcej' });
  await expect(arkusz).toBeVisible();
  return arkusz;
}

for (const widok of [
  { szerokosc: 360, wysokosc: 640 },
  { szerokosc: 360, wysokosc: 740 },
  { szerokosc: 390, wysokosc: 844 },
] as const) {
  test.describe(`Arkusz „Więcej” na telefonie ${widok.szerokosc}×${widok.wysokosc}`, () => {
    test.use({ viewport: { width: widok.szerokosc, height: widok.wysokosc }, hasTouch: true });

    test.beforeEach(async ({ page }) => {
      test.setTimeout(90_000);
      await login(page);
    });

    test('każda pozycja jest w całości widoczna i trafialna pierwszym dotknięciem', async ({
      page,
    }) => {
      const bledy: string[] = [];
      page.on('pageerror', (blad) => bledy.push(blad.message));

      await page.goto('/dashboard');
      await waitForPage(page);

      const arkusz = await otworzArkusz(page);
      const pozycje = arkusz.getByRole('link');
      await expect(pozycje).toHaveText(['Sezon', 'Drużyny', 'Klub', 'Ustawienia']);

      // Arkusz stoi nad kapsułą, a nie na samej krawędzi ekranu — inaczej
      // ostatnia pozycja chowa się pod paskiem przeglądarki / Home Indicatorem.
      const ramkaArkusza = await arkusz.boundingBox();
      const ramkaKapsuly = await page
        .getByRole('navigation', { name: 'Nawigacja (dolna)' })
        .boundingBox();
      expect((ramkaArkusza?.y ?? 0) + (ramkaArkusza?.height ?? 0)).toBeLessThanOrEqual(
        (ramkaKapsuly?.y ?? 0) - 8,
      );
      expect(ramkaArkusza?.y ?? 0).toBeGreaterThanOrEqual(0);

      // Lista może się przewijać, więc każdą pozycję dowozimy do widoku.
      for (const pozycja of await pozycje.all()) {
        await pozycja.scrollIntoViewIfNeeded();
        const ramka = await pozycja.boundingBox();
        const href = await pozycja.getAttribute('href');

        expect(ramka?.height ?? 0).toBeGreaterThanOrEqual(48);
        expect(ramka?.y ?? 0).toBeGreaterThanOrEqual(0);
        expect((ramka?.y ?? 0) + (ramka?.height ?? 0)).toBeLessThanOrEqual(widok.wysokosc);

        const srodekX = (ramka?.x ?? 0) + (ramka?.width ?? 0) / 2;
        const srodekY = (ramka?.y ?? 0) + (ramka?.height ?? 0) / 2;
        const trafienie = await trafienieW(page, srodekX, srodekY);

        // Tapnięcie trafia w link w arkuszu, a nie w tło ani w kapsułę.
        expect(trafienie.wArkuszu, `elementFromPoint dla ${href}`).toBe(true);
        expect(trafienie.href, `elementFromPoint dla ${href}`).toBe(href);
      }

      expect(bledy).toEqual([]);
    });
    test('każda pozycja nawiguje na swoją trasę i zamyka arkusz', async ({ page }) => {
      await page.goto('/dashboard');
      await waitForPage(page);

      for (const [nazwa, trasa] of [
        ['Sezon', /\/sezon$/],
        ['Drużyny', /\/druzyny$/],
        ['Klub', /\/klub$/],
        ['Ustawienia', /\/ustawienia$/],
      ] as const) {
        const arkusz = await otworzArkusz(page);
        await arkusz.getByRole('link', { name: nazwa }).click();

        await page.waitForURL(trasa);
        await waitForPage(page);
        // Po wejściu na trasę arkusz znika sam (zmiana ścieżki).
        await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
      }

      // Tapnięcie pozycji bieżącej trasy („Ustawienia” na `/ustawienia`) nie
      // zmienia ścieżki — arkusz musi zamknąć się sam.
      const arkusz = await otworzArkusz(page);
      await arkusz.getByRole('link', { name: 'Ustawienia' }).click();
      await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/ustawienia$/);
    });

    test('sekwencja „Więcej → Sezon → główna zakładka” nie otwiera arkusza ponownie', async ({
      page,
    }) => {
      // Cztery przebiegi (Pulpit, Kadra, Plan, Dane), każdy z pełnym
      // wejściem na `/dashboard` i powrotem przez `/sezon` — 90 s z `beforeEach`
      // nie wystarcza na wszystkie (networkidle po każdej nawigacji).
      test.setTimeout(240_000);

      const dolna = page.getByRole('navigation', { name: 'Nawigacja (dolna)' });

      // `aria-label` zakładek to pełne nazwy z `dane.ts` (`label`), a nie
      // krótkie podpisy z kapsuły (`Plan`, `Dane`).
      for (const [zakladka, trasa] of [
        ['Pulpit', /\/dashboard$/],
        ['Kadra', /\/kadra$/],
        ['Kalendarz', /\/kalendarz$/],
        ['Dane', /\/statystyki$/],
      ] as const) {
        await page.goto('/dashboard');
        await waitForPage(page);

        // 1. „Więcej” → „Sezon”: arkusz znika razem ze zmianą trasy.
        const arkusz = await otworzArkusz(page);
        await arkusz.getByRole('link', { name: 'Sezon' }).click();
        await page.waitForURL(/\/sezon$/);
        await waitForPage(page);
        await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);

        // 2. Powrót główną zakładką: powrót na trasę, na której arkusz był
        //    otwarty, nie może „przypomnieć” menu ani zostawić po nim tła.
        await dolna.getByRole('link', { name: zakladka }).click();
        await page.waitForURL(trasa);
        await waitForPage(page);

        await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
        await expect(page.getByTestId('tlo-arkusza-wiecej')).toHaveCount(0);
        await expect(dolna.getByRole('button', { name: 'Więcej' })).toHaveAttribute(
          'aria-expanded',
          'false',
        );
        await expect(dolna.getByRole('link', { name: zakladka })).toHaveAttribute(
          'aria-current',
          'page',
        );
        // Zamknięcie oddaje też przewijanie dokumentu (brak blokady tła).
        await expect
          .poll(() => page.evaluate(() => document.body.style.overflow))
          .toBe('');
      }
    });

    test('„×”, tapnięcie w tło i Escape zamykają arkusz bez zmiany trasy', async ({ page }) => {
      await page.goto('/dashboard');
      await waitForPage(page);

      let arkusz = await otworzArkusz(page);
      await arkusz.getByRole('button', { name: 'Zamknij menu' }).click();
      await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/dashboard$/);

      arkusz = await otworzArkusz(page);
      // Tło nad arkuszem: punkt w górnej części ekranu trafia w tło, nie w link.
      const trafienie = await trafienieW(page, 12, 60);
      expect(trafienie.tag).toBe('BUTTON');
      await page.touchscreen.tap(12, 60);
      await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/dashboard$/);

      // Escape też zamyka (klawiatura podłączona do telefonu).
      await otworzArkusz(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Więcej' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/dashboard$/);
    });

  });
}
