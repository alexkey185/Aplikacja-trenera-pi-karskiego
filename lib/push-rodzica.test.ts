import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik etapu 1 Web Pusha dla rodzica (2026-12-25).
 *
 * Rodzic ma dostać ten sam przełącznik co kadra — bez blokady roli, z jedyną
 * blokadą konta demo (jest wspólne dla wszystkich odwiedzających). Test czyta
 * źródła, bo komponentów nie da się tu wyrenderować (vitest w Node, bez DOM),
 * a regresja byłaby cicha: karta dalej by istniała, tylko znowu nic by nie
 * robiła (jak przed 2026-12-25).
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(process.cwd(), ...czesci), 'utf8').replace(/\r\n/g, '\n');

describe('push dla rodzica — etap 1', () => {
  it('/rodzic/ustawienia ma przełącznik push z blokadą tylko dla demo', () => {
    const zrodlo = czytaj('app', '(rodzic)', 'rodzic', 'ustawienia', 'page.tsx');

    expect(zrodlo).toContain('<PushToggle');
    // Blokada jest warunkowa (konto demo), a nie stałym komunikatem o roli.
    expect(zrodlo).toContain('blokada={');
    expect(zrodlo).toContain('isDemo');
    expect(zrodlo).not.toContain('blokada="');
    expect(zrodlo).not.toContain('na koncie rodzica nie ma tu nic do włączania');
  });

  it('PushToggle przy iOS (Safari bez ikony) prowadzi do /instalacji', () => {
    const zrodlo = czytaj('components', 'PushToggle.tsx');

    expect(zrodlo).toContain("stan === 'wymaga-instalacji'");
    expect(zrodlo).toContain('href="/instalacja"');
    expect(zrodlo).toContain('Jak dodać ikonę na ekran główny');
  });

  it('akcje push nie sprawdzają roli — tylko sesja i konto demo', () => {
    const zrodlo = czytaj('lib', 'powiadomienia-akcje.ts');

    expect(zrodlo).not.toMatch(/requireTeamRole/);
    expect(zrodlo).not.toContain('druzyna_czlonkowie');
    expect(zrodlo).toContain("czyKontoDemo(await getAuthUser())");
  });

  it('testowy push celuje w panel rodzica, nie w pulpit trenera', () => {
    const zrodlo = czytaj('lib', 'powiadomienia-akcje.ts');

    expect(zrodlo).toContain('isParentOnly()');
    expect(zrodlo).toContain('urlTestowegoPusha(');
    // Cel nie może być już zaszyty na sztywno w wysyłce testowej.
    expect(zrodlo).not.toContain("url: '/',");
  });
});
