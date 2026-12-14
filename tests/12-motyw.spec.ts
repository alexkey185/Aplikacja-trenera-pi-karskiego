import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Motyw aplikacji: system / jasny / ciemny.
 *
 * Jedno miejsce zmiany: kafelki w `/ustawienia` → „Wygląd”. Domyślnie działa
 * jasny motyw (bez zapisanego wyboru `localStorage` aplikacja startuje z klasą
 * `light` nawet przy ciemnym `prefers-color-scheme`), a w górnym pasku (TopBar)
 * nie ma żadnej ikony motywu — sprawdza to ostatni test.
 *
 * Palety żyją w app/globals.css jako tokeny CSS, więc sprawdzamy realne
 * obliczone tło <body> — to jedyny sposób, żeby złapać sytuację, w której
 * przełącznik zmienia klasę, ale paleta się nie podstawia.
 */

const TLO_JASNE = 'rgb(241, 245, 249)'; // --color-surface-0 w motywie jasnym
const TLO_CIEMNE = 'rgb(2, 6, 23)'; //   --color-surface-0 w motywie ciemnym

const tloBody = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe('Motyw jasny / ciemny', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('przełącznik zmienia paletę i zapamiętuje wybór po odświeżeniu', async ({ page }) => {
    await page.goto('/ustawienia');

    await page.getByTestId('theme-option-light').click();
    await expect(page.locator('html')).toHaveClass(/light/);
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);

    // Wybór jest w localStorage, więc musi przetrwać pełne przeładowanie.
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/light/);
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);

    await page.getByTestId('theme-option-dark').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect.poll(() => tloBody(page)).toBe(TLO_CIEMNE);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('talent-theme')))
      .toBe('dark');

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect.poll(() => tloBody(page)).toBe(TLO_CIEMNE);
  });

  test('motyw "systemowy" podąża za prefers-color-scheme i zapamiętuje wybór', async ({ page }) => {
    await page.goto('/ustawienia');
    await page.getByTestId('theme-option-system').click();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('talent-theme')))
      .toBe('system');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => tloBody(page)).toBe(TLO_CIEMNE);

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect.poll(() => tloBody(page)).toBe(TLO_CIEMNE);
  });

  test('w jasnym motywie nagłówki dostają ciemny tekst', async ({ page }) => {
    await page.goto('/ustawienia');
    await page.getByTestId('theme-option-light').click();
    await expect(page.locator('html')).toHaveClass(/light/);

    const naglowek = page.getByRole('heading', { name: 'Wygląd' });
    await expect(naglowek).toBeVisible();
    await expect
      .poll(() => naglowek.evaluate((el) => getComputedStyle(el).color))
      .toBe('rgb(15, 23, 42)');
  });

  test('wybór motywu jest wspólny dla całej aplikacji, nie tylko dla Ustawień', async ({ page }) => {
    await page.goto('/ustawienia');
    await page.getByTestId('theme-option-light').click();
    await expect(page.locator('html')).toHaveClass(/light/);

    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveClass(/light/);
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);
  });

  test('świeża sesja bez zapisanego wyboru startuje w jasnym motywie', async ({ page }) => {
    // Brak wpisu `talent-theme` = domyślny jasny motyw (`defaultTheme="light"`),
    // nawet gdy system operacyjny preferuje ciemny `prefers-color-scheme`.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.evaluate(() => localStorage.removeItem('talent-theme'));

    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);

    await page.goto('/ustawienia');
    await expect(page.getByTestId('theme-option-light')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('poza Ustawieniami nie ma żadnego przełącznika motywu', async ({ page }) => {
    for (const sciezka of ['/dashboard', '/kalendarz', '/kadra']) {
      await page.goto(sciezka);

      // Ani wariantu cyklicznego z TopBaru, ani kafelków — jedno miejsce zmiany.
      await expect(page.getByTestId('theme-toggle-cycle')).toHaveCount(0);
      await expect(page.getByTestId('theme-option-system')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /motyw/i })).toHaveCount(0);
    }

    // Kafelki są wyłącznie tam, gdzie ich miejsce.
    await page.goto('/ustawienia');
    await expect(page.getByTestId('theme-option-system')).toBeVisible();
    await expect(page.getByTestId('theme-option-light')).toBeVisible();
    await expect(page.getByTestId('theme-option-dark')).toBeVisible();
  });

  test('fokus klawiatury jest widoczny w obu motywach', async ({ page }) => {
    // Globalna reguła :focus-visible w app/globals.css rysuje obwódkę z tokenu
    // --color-focus. Bez niej nawigacja Tabem była niewidoczna.
    for (const [motyw, kolor] of [
      ['light', 'rgb(21, 128, 61)'],
      ['dark', 'rgb(74, 222, 128)'],
    ] as const) {
      await page.goto('/ustawienia');
      await page.getByTestId(`theme-option-${motyw}`).click();
      await expect(page.locator('html')).toHaveClass(new RegExp(motyw));

      // Wiele komponentów ma transition-all, a ono obejmuje też outline-color —
      // bez wyłączenia animacji zmierzylibyśmy kolor w połowie przejścia.
      await page.addStyleTag({
        content: '*, *::before, *::after { transition-duration: 0s !important; }',
      });

      // Tab z paska adresu trafia najpierw w elementy nawigacji — sprawdzamy
      // pierwszy, który faktycznie dostał widoczny outline.
      let outline = '';
      for (let i = 0; i < 12 && outline === ''; i += 1) {
        await page.keyboard.press('Tab');
        outline = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return '';
          const s = getComputedStyle(el);
          return s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2 ? s.outlineColor : '';
        });
      }
      expect(outline, `brak obwódki fokusu w motywie ${motyw}`).toBe(kolor);
    }
  });
});
