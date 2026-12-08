import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Motyw aplikacji: system / jasny / ciemny.
 *
 * Dwa wejścia: kafelki w /ustawienia i kompaktowy przycisk w górnym pasku
 * (TopBar), który cyklicznie przełącza system → jasny → ciemny.
 * Świadomie się nie dublują: na /ustawienia ikona w TopBarze jest wyłączona
 * (props `pokazPrzelacznikMotywu={false}`), bo kafelki pokazują pełny stan.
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
  });

  test('motyw "systemowy" podąża za prefers-color-scheme', async ({ page }) => {
    await page.goto('/ustawienia');
    await page.getByTestId('theme-option-system').click();

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);

    await page.emulateMedia({ colorScheme: 'dark' });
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

  test('przełącznik w górnym pasku cyklicznie zmienia motyw (system → jasny → ciemny)', async ({
    page,
  }) => {
    // Stan wyjściowy ustawiamy kafelkami w /ustawieniach, żeby test nie zależał
    // od motywu systemu operacyjnego maszyny, na której go uruchomiono.
    await page.goto('/ustawienia');
    await page.getByTestId('theme-option-system').click();

    await page.goto('/dashboard');
    const przelacznik = page.getByTestId('theme-toggle-cycle');
    await expect(przelacznik).toBeVisible();
    await expect(przelacznik).toHaveAttribute('aria-label', /systemowy/i);

    await przelacznik.click(); // system → jasny
    await expect(page.locator('html')).toHaveClass(/light/);
    await expect.poll(() => tloBody(page)).toBe(TLO_JASNE);
    await expect(przelacznik).toHaveAttribute('aria-label', /jasny/i);

    await przelacznik.click(); // jasny → ciemny
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect.poll(() => tloBody(page)).toBe(TLO_CIEMNE);
    await expect(przelacznik).toHaveAttribute('aria-label', /ciemny/i);

    await przelacznik.click(); // ciemny → system
    await expect(przelacznik).toHaveAttribute('aria-label', /systemowy/i);

    // Wybór siedzi w localStorage, więc po twardym odświeżeniu ikona pokazuje
    // ten sam tryb — inaczej przycisk „gubiłby” ustawienie zapisane wcześniej
    // z /ustawień.
    await page.reload();
    await expect(przelacznik).toHaveAttribute('aria-label', /systemowy/i);
  });

  test('na /ustawienia ikona znika, żeby nie dublować kafelków', async ({ page }) => {
    await page.goto('/ustawienia');

    // Wybór motywu jest tutaj, ale tylko w karcie „Wygląd”.
    await expect(page.getByTestId('theme-option-system')).toBeVisible();
    await expect(page.getByTestId('theme-toggle-cycle')).toHaveCount(0);

    // Na Pulpicie ikona wraca — tam jest jedynym wejściem do zmiany motywu.
    await page.goto('/dashboard');
    await expect(page.getByTestId('theme-toggle-cycle')).toBeVisible();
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
