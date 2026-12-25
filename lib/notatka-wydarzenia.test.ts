import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik notatki wydarzenia (`treningi.notatki`) widocznej dla rodzica.
 *
 * Do 2026-12-25 kolumna nie była czytana w `app/(rodzic)/**` w ogóle: trener
 * wpisywał „Zbiórka 17:30”, a rodzic nie miał tego gdzie zobaczyć — i nie miał
 * pojęcia, że pole widzi ktokolwiek poza kadrą. Test pilnuje trzech rzeczy:
 *
 *  1. formularze trenera podpisują pole jako informację DLA RODZICÓW
 *     (inaczej wróci prywatna uwaga o zawodniku wpisana w notatkę wydarzenia),
 *  2. `lib/rodzic.ts` czyta `notatki` w każdym zapytaniu o `treningi`
 *     (panel, karta dziecka, kalendarz),
 *  3. wszystkie trzy ekrany rodzica renderują ten sam blok
 *     (`components/NotatkaWydarzenia.tsx`).
 *
 * Test czyta źródła, bo komponentów nie da się tu wyrenderować (vitest chodzi
 * w środowisku `node`, bez DOM) — tak samo jak `lib/arkusz-wiecej.test.ts`.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(process.cwd(), ...czesci), 'utf8').replace(/\r\n/g, '\n');

const FORMULARZE_TRENERA = [
  ['app', '(app)', 'kalendarz', 'nowy', 'NowyTreningForm.tsx'],
  ['app', '(app)', 'kalendarz', '[id]', 'edytuj', 'EdytujForm.tsx'],
] as const;

const EKRANY_RODZICA = [
  ['app', '(rodzic)', 'rodzic', 'page.tsx'],
  ['app', '(rodzic)', 'rodzic', 'dziecko', '[id]', 'page.tsx'],
  ['app', '(rodzic)', 'rodzic', 'kalendarz', 'page.tsx'],
] as const;

describe('notatka wydarzenia widoczna dla rodziców', () => {
  it('formularze trenera podpisują pole jako informację dla rodziców', () => {
    for (const plik of FORMULARZE_TRENERA) {
      const zrodlo = czytaj(...plik);
      const nazwa = plik.join('/');

      expect(zrodlo, `${nazwa}: brak etykiety`).toContain(
        'label="Informacja dla rodziców / notatka"',
      );
      expect(zrodlo, `${nazwa}: brak ostrzeżenia w podpowiedzi`).toContain(
        'Widzą to rodzice zawodników',
      );
      // Nazwa pola w bazie zostaje bez zmian — inaczej zapis przestałby działać.
      expect(zrodlo, `${nazwa}: brak pola notatki`).toContain('name="notatki"');
    }
  });

  it('lib/rodzic.ts czyta kolumnę notatki w każdym zapytaniu o treningi', () => {
    const zrodlo = czytaj('lib', 'rodzic.ts');
    const zapytania = zrodlo.match(/\.from\('treningi'\)\s*\.select\(([^)]*)\)/g) ?? [];

    // Panel (3 najbliższe), karta dziecka (5 najbliższych), kalendarz miesiąca.
    expect(zapytania.length).toBeGreaterThanOrEqual(3);
    for (const zapytanie of zapytania) {
      expect(zapytanie, `zapytanie bez notatek: ${zapytanie.slice(0, 60)}`).toContain(
        'notatki',
      );
    }
  });

  it('wszystkie ekrany rodzica renderują ten sam blok notatki', () => {
    for (const plik of EKRANY_RODZICA) {
      const zrodlo = czytaj(...plik);
      const nazwa = plik.join('/');

      expect(zrodlo, `${nazwa}: brak importu bloku`).toContain(
        "from '@/components/NotatkaWydarzenia'",
      );
      expect(zrodlo, `${nazwa}: blok nie jest renderowany`).toContain(
        '<NotatkaWydarzenia notatki={wydarzenie.notatki}',
      );
    }
  });

  it('pusta notatka nie renderuje pustej ramki', () => {
    const zrodlo = czytaj('components', 'NotatkaWydarzenia.tsx');

    expect(zrodlo).toContain('const tekst = notatki?.trim();');
    expect(zrodlo).toContain('if (!tekst) return null;');
    expect(zrodlo).toContain('Informacja od trenera:');
    expect(zrodlo).toContain('whitespace-pre-wrap');
  });
});
