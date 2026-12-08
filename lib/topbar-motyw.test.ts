import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik zasady „jedno ustawienie = jedno miejsce”.
 *
 * Kompaktowa ikona motywu w TopBarze jest potrzebna na Pulpicie, Kadrze,
 * Kalendarzu itd. — tam to jedyny sposób zmiany motywu. Na `/ustawienia`
 * dublowałaby jednak kartę „Wygląd” (trzy kafelki ze stanem i opisami),
 * dlatego strona wyłącza ją propsem `pokazPrzelacznikMotywu={false}`.
 *
 * Ten test czyta źródła, bo komponentu nie da się tu wyrenderować (vitest
 * chodzi w środowisku `node`, bez DOM). Chodzi o to, żeby kolejny refaktor
 * nagłówków nie przywrócił podwójnego przełącznika po cichu.
 */

const KORZEN_STRON = join('app', '(app)');
const POMIJANE_KATALOGI = new Set(['node_modules', '.next', '.git']);

const topBar = readFileSync(join('components', 'TopBar.tsx'), 'utf8');
const ustawienia = readFileSync(join(KORZEN_STRON, 'ustawienia', 'page.tsx'), 'utf8');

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

describe('przełącznik motywu w TopBarze', () => {
  it('jest domyślnie widoczny', () => {
    // Bez domyślnego `true` strony, które nie przekazują propsa (Pulpit, Kadra,
    // Kalendarz, Statystyki…), straciłyby jedyne wejście do zmiany motywu.
    expect(topBar).toMatch(/pokazPrzelacznikMotywu\s*=\s*true/);
    expect(topBar).toMatch(/\{pokazPrzelacznikMotywu\s*&&\s*<ThemeToggleCycle\s*\/>\}/);
  });

  it('jest wyłączony na /ustawienia, gdzie motyw ustawiają kafelki', () => {
    expect(ustawienia).toMatch(/pokazPrzelacznikMotywu=\{false\}/);
    // Karta „Wygląd” musi tam zostać — inaczej użytkownik nie zmieni motywu.
    expect(ustawienia).toMatch(/<ThemeToggle\s*\/>/);
  });

  it('tylko /ustawienia wyłącza ikonę — pozostałe strony zostają bez zmian', () => {
    const zPropsem = plikiStron(KORZEN_STRON)
      .filter((plik) => readFileSync(plik, 'utf8').includes('pokazPrzelacznikMotywu'))
      .map((plik) => relative(process.cwd(), plik).replace(/\\/g, '/'));

    expect(zPropsem).toEqual(['app/(app)/ustawienia/page.tsx']);
  });
});
