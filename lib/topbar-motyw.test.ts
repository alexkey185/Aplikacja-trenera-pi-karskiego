import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik zasady „jedno ustawienie = jedno miejsce” dla motywu.
 *
 * Motyw zmienia się wyłącznie w `/ustawienia` (karta „Wygląd” z kafelkami
 * system / jasny / ciemny). Wcześniej obok przełącznika drużyn w TopBarze
 * siedziała dodatkowo cykliczna ikona, przez co na Pulpicie, Kadrze czy
 * Kalendarzu działał drugi przełącznik tego samego ustawienia — a domyślnie
 * obowiązuje jasny motyw.
 *
 * Test czyta źródła, bo komponentów nie da się tu wyrenderować (vitest chodzi
 * w środowisku `node`, bez DOM). Chodzi o to, żeby kolejny refaktor nagłówków
 * nie przywrócił ikony po cichu.
 */

const KORZEN_APP = join('app');
const POMIJANE_KATALOGI = new Set(['node_modules', '.next', '.git']);

const topBar = readFileSync(join('components', 'TopBar.tsx'), 'utf8');
const themeToggle = readFileSync(join('components', 'ThemeToggle.tsx'), 'utf8');
const themeProvider = readFileSync(join('components', 'ThemeProvider.tsx'), 'utf8');
const layout = readFileSync(join('app', 'layout.tsx'), 'utf8');

function plikiStron(katalog: string): string[] {
  const wynik: string[] = [];
  for (const wpis of readdirSync(katalog, { withFileTypes: true })) {
    if (POMIJANE_KATALOGI.has(wpis.name)) continue;
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      wynik.push(...plikiStron(sciezka));
      continue;
    }
    if (wpis.name === 'page.tsx') wynik.push(sciezka.replace(/\\/g, '/'));
  }
  return wynik;
}

describe('motyw zmienia się tylko w Ustawieniach', () => {
  it('górny pasek nie ma przełącznika motywu', () => {
    // TopBar to przełącznik drużyny i skrót do zarządzania nimi — nic więcej.
    expect(topBar).not.toMatch(/ThemeToggle/);
  });

  it('nie istnieje wariant cykliczny (ikona) obok kafelków', () => {
    expect(themeToggle).not.toMatch(/ThemeToggleCycle/);
    expect(themeToggle).not.toMatch(/theme-toggle-cycle/);
  });

  it('kafelki motywu renderują się tylko na ekranach ustawień', () => {
    const zeZmianaMotywu = plikiStron(KORZEN_APP)
      .filter((plik) => readFileSync(plik, 'utf8').includes('<ThemeToggle'))
      .map((plik) => relative(process.cwd(), plik).replace(/\\/g, '/'));

    expect(zeZmianaMotywu).toEqual([
      'app/(app)/ustawienia/page.tsx',
      'app/(rodzic)/rodzic/ustawienia/page.tsx',
    ]);
  });

  it('domyślnym motywem jest jasny, a systemowy zostaje opcją', () => {
    expect(themeProvider).toMatch(/defaultTheme="light"/);
    expect(themeProvider).toContain('enableSystem');
    expect(themeProvider).toContain('storageKey="talent-theme"');

    // Serwerowy HTML od razu ma klasę `light`, więc pierwsze malowanie
    // korzysta z jasnych tokenów bez mignięcia ciemnej palety.
    expect(layout).toContain('<html lang="pl" className="light" suppressHydrationWarning>');
    // Skrypt anty-FOUC nadal obsługuje `dark` i `system`, a brak wpisu
    // (lub `light`) daje jasny motyw.
    expect(layout).toContain("var s=localStorage.getItem('talent-theme')");
    expect(layout).toContain("s==='dark'||(s==='system'&&ciemny)");
    // Pasek adresu PWA idzie za systemowym schematem: jasny `surface-0`
    // (domyślny motyw) i ciemny `surface-0` przy `prefers-color-scheme: dark`.
    expect(layout).toContain("{ media: '(prefers-color-scheme: light)', color: '#f1f5f9' }");
    expect(layout).toContain("{ media: '(prefers-color-scheme: dark)', color: '#020617' }");
    expect(layout).not.toMatch(/themeColor: '#/);
  });
});
