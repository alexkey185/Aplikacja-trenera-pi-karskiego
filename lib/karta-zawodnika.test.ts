import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik układu karty zawodnika (grudzień 2026).
 *
 * Ustalenia z trenerem:
 *  • Edytuj / Usuń siedzą w górnym pasku obok powrotu do kadry (44×44 px),
 *    a nie w wierszu wewnątrz karty, gdzie przy 360 px zabierały miejsce
 *    imieniu i nazwisku,
 *  • na telefonie karta tożsamości i frekwencji mają `p-4` (desktop `sm:p-6`),
 *    a blok z numerem na koszulce `h-14 w-14` (desktop `sm:h-20 sm:w-20`),
 *  • nazwisko łamie się między wyrazami — bez `break-all`/`break-words`,
 *  • pigułki pozycji i rocznika stoją w jednym rzędzie (`gap-1.5`),
 *  • wszystkie kolory pochodzą z tokenów `app/globals.css`, także wypełnienia
 *    SVG (wcześniej był tam literalny hex).
 *
 * Test czyta źródła, bo vitest chodzi w środowisku `node` bez DOM — tak samo
 * jak `pulpit-desktop-okno.test.ts` czy `topbar-motyw.test.ts`.
 */

const karta = readFileSync(
  join('app', '(app)', 'zawodnicy', '[id]', 'page.tsx'),
  'utf8',
);
const usuwanie = readFileSync(
  join('app', '(app)', 'zawodnicy', '[id]', 'edytuj', 'DeleteButton.tsx'),
  'utf8',
);
const opiekunowie = readFileSync(
  join('app', '(app)', 'zawodnicy', '[id]', 'OpiekunowieManager.tsx'),
  'utf8',
);

describe('górny pasek karty zawodnika', () => {
  it('akcje Edytuj / Usuń są w pasku obok powrotu, a nie w karcie', () => {
    const pasek = karta.indexOf('data-testid="pasek-karty-zawodnika"');
    const edytuj = karta.indexOf('aria-label="Edytuj zawodnika"');
    const usun = karta.indexOf('<DeleteButton id={idNum} compact />');
    const kartaToksamosci = karta.indexOf('data-testid="karta-zawodnika"');

    expect(pasek).toBeGreaterThan(-1);
    expect(edytuj).toBeGreaterThan(pasek);
    expect(usun).toBeGreaterThan(edytuj);
    expect(kartaToksamosci).toBeGreaterThan(usun);
  });

  it('każdy przycisk paska ma cel dotyku 44×44 px i aria-label', () => {
    expect(karta).toMatch(/aria-label="Wróć do listy kadry"[\s\S]*?h-11 w-11/);
    expect(karta).toMatch(/aria-label="Edytuj zawodnika"[\s\S]*?h-11 w-11/);
    expect(usuwanie).toContain('aria-label="Usuń zawodnika"');
    expect(usuwanie).toContain('h-11 w-11');
  });

  it('tytuł paska może się uciąć, żeby przy 360 px nic nie wystawało', () => {
    // `min-w-0` + `truncate` na h1 i `shrink-0` na akcjach: flex nie wypycha
    // szerokości ponad kontener, więc `overflow-x` zostaje bez zmian.
    expect(karta).toMatch(/min-w-0 flex-1 truncate/);
    expect(karta).toMatch(/flex shrink-0 items-center gap-2/);
  });
});

describe('karta tożsamości zawodnika', () => {
  it('na telefonie ma zwarty padding i mniejszy numer na koszulce', () => {
    expect(karta).toMatch(/data-testid="karta-zawodnika"[\s\S]*?p-4[\s\S]*?sm:p-6/);
    expect(karta).toContain('h-14 w-14');
    expect(karta).toContain('sm:h-20 sm:w-20');
    expect(karta).toMatch(/h-14 w-14 shrink-0[\s\S]*?sm:h-20 sm:w-20/);
    // Numer i inicjały zachowują tę samą logikę co lista kadry.
    expect(karta).toMatch(/zawodnik\.numer != null \?/);
    expect(karta).toContain('inicjalyZawodnika');
  });

  it('nazwisko łamie się między wyrazami, nie w środku słowa', () => {
    expect(karta).not.toContain('break-all');
    expect(karta).not.toContain('break-words');
    expect(karta).toContain('text-xl font-bold leading-snug tracking-tight text-fg');
    expect(karta).toContain('sm:text-2xl');
  });

  it('pigułki pozycji i rocznika stoją w jednym rzędzie na tokenach', () => {
    expect(karta).toContain('mt-2 flex flex-wrap items-center gap-1.5');
    expect(karta).toContain('border-ok/40 bg-ok/10');
    expect(karta).toContain('text-ok-strong');
    expect(karta).toContain('border-warn/40 bg-warn/10');
    expect(karta).toContain('text-warn-strong');
    expect(karta).toContain('border-info/40 bg-info/10');
  });

  it('awatar używa pary tokenów o kontraście AA w obu motywach', () => {
    expect(karta).toContain('from-ok-solid to-ok-strong');
    expect(karta).toContain('text-on-ok');
  });
});

describe('karta frekwencji i pozostałe sekcje', () => {
  it('frekwencja ma padding mobilny i zachowane sekcje', () => {
    expect(karta).toMatch(/p-4[\s\S]*?sm:p-6[\s\S]*?data-testid="karta-frekwencji"/);
    expect(karta).toContain('Historia treningów');
    expect(karta).toContain('Notatki trenera');
    expect(karta).toContain('<OpiekunowieManager');
  });

  it('wypełnienia SVG i liczników pochodzą z tokenów, nie z hexów', () => {
    expect(karta).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(karta).toContain("'var(--color-ok)'");
    expect(karta).toContain("'var(--color-warn)'");
    expect(karta).toContain("'var(--color-danger)'");
    expect(karta).toContain('border-ok/30 bg-ok/10');
    expect(karta).toContain('border-danger/30 bg-danger/10');
  });

  it('miesiące historii używają tych samych tokenów w obu motywach', () => {
    expect(karta).toMatch(/bg-ok\/10[\s\S]*?border-ok\/40/);
    expect(karta).toMatch(/bg-warn\/10[\s\S]*?border-warn\/40/);
    expect(karta).toMatch(/bg-danger\/10[\s\S]*?border-danger\/40/);
  });
});

describe('kolory komponentów karty', () => {
  it('karta, usuwanie i opiekunowie nie wracają do palety Tailwinda', () => {
    for (const zrodlo of [karta, usuwanie, opiekunowie]) {
      expect(zrodlo).not.toMatch(
        /\b(?:bg|text|border|ring|fill|stroke|from|to|via)-(?:green|red|amber|yellow|blue|emerald|rose)-/,
      );
    }
  });

  it('przyciski ikonowe opiekunów mają 44×44 px', () => {
    expect(opiekunowie).toMatch(/aria-label=\{`Odłącz opiekuna[\s\S]*?h-11 w-11/);
    expect(opiekunowie).toMatch(/aria-label=\{`Cofnij zaproszenie[\s\S]*?h-11 w-11/);
  });
});
