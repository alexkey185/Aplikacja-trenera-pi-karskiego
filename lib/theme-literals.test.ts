import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik drugiej strony motywu: kodu.
 *
 * Paleta żyje w app/globals.css, więc komponent, który wpisze literalny kolor
 * (text-white, bg-slate-900, bg-[#0f172a]) po cichu rozjeżdża jeden z motywów.
 * Ten test skanuje app/ i components/ i wywala `npm test`, gdy taki literal
 * wróci — razem z numerem linii, żeby poprawka była natychmiastowa.
 *
 * Wyjątki są jawne i uzasadnione: kolory brandowe, ramka logo i wydruk A4.
 */

const KORZENIE = ['app', 'components'];
const ROZSZERZENIA = ['.ts', '.tsx'];
const POMIJANE_KATALOGI = new Set(['node_modules', '.next', '.git', 'test-results', 'playwright-report']);

/** Pliki w całości zwolnione z reguły. */
const WYJATKI_PLIKOW = [
  // Wgrane logo klubu leży na białej ramce w obu motywach.
  'components/PageHeaderLogo.tsx',
  // Oficjalne kolory „G” Google'a są częścią znaku marki, nie motywu.
  'components/GoogleSignInButton.tsx',
  // `themeColor` trafia do <meta>, zanim powstanie DOM i zmienne CSS.
  'app/layout.tsx',
  // Wyłącznie komentarze z przykładami odcieni pigułki frekwencji.
  'components/dashboard/PigulkaFrekwencji.tsx',
];

/** Fragmenty klas, które są świadomą decyzją produktową, nie przeoczeniem. */
const WYJATKI_WZORCOW = [
  // Swatch "neutralnego" koloru drużyny — użytkownik wybiera go z palety.
  'bg-slate-500',
  // Złoty badge numeru zawodnika ma własne, bursztynowe tło w obu motywach.
  'text-slate-900',
];

const ZAKAZANE = [
  {
    wzor: /\b(?:bg|text|border|ring|fill|stroke|from|to|via)-(?:white|black)(?:\/\d+)?/g,
    opis: 'literalna biel/czerń zamiast tokenu',
  },
  {
    wzor: /\b(?:bg|text|border|ring|fill|stroke)-(?:slate|gray|zinc|neutral|stone)-\d{2,3}(?:\/\d+)?/g,
    opis: 'szary z palety Tailwinda zamiast tokenu',
  },
  {
    wzor: /\b(?:bg|text|border|ring|fill|stroke)-\[#/g,
    opis: 'arbitralny hex w klasie',
  },
  {
    // `style={{ color: '#22c55e' }}`, `stroke="#22c55e"` — ta sama pułapka,
    // tylko poza klasami Tailwinda.
    wzor: /#[0-9a-fA-F]{3,8}\b/g,
    opis: 'literalny hex w stylu lub SVG',
  },
  {
    wzor: /\brgba?\(/g,
    opis: 'literalny rgba() zamiast tokenu',
  },
];

function plikiZrodlowe(katalog: string): string[] {
  const wynik: string[] = [];
  for (const wpis of readdirSync(katalog, { withFileTypes: true })) {
    if (POMIJANE_KATALOGI.has(wpis.name)) continue;
    const sciezka = join(katalog, wpis.name);
    if (wpis.isDirectory()) {
      wynik.push(...plikiZrodlowe(sciezka));
      continue;
    }
    if (!ROZSZERZENIA.some((r) => wpis.name.endsWith(r))) continue;
    if (wpis.name.includes('.test.') || wpis.name.includes('.spec.')) continue;
    wynik.push(sciezka);
  }
  return wynik;
}

function naruszenia(): string[] {
  const lista: string[] = [];
  for (const plik of KORZENIE.flatMap((k) => plikiZrodlowe(k))) {
    const rel = relative(process.cwd(), plik).replace(/\\/g, '/');
    if (WYJATKI_PLIKOW.includes(rel) || rel.includes('eksport')) continue;

    readFileSync(plik, 'utf8')
      .split('\n')
      .forEach((linia, indeks) => {
        for (const { wzor, opis } of ZAKAZANE) {
          for (const trafienie of linia.matchAll(wzor)) {
            if (WYJATKI_WZORCOW.some((w) => trafienie[0].startsWith(w))) continue;
            lista.push(`${rel}:${indeks + 1} → ${trafienie[0]} (${opis})`);
          }
        }
      });
  }
  return lista;
}

describe('literalne kolory w komponentach', () => {
  it('każdy kolor pochodzi z tokenów motywu', () => {
    const znalezione = naruszenia();
    expect(znalezione, `Użyj tokenu z app/globals.css zamiast literału:\n${znalezione.join('\n')}`).toEqual([]);
  });

  it('wykres frekwencji i przycisk drużyny biorą kolor z tokenów', () => {
    // SVG nie przyjmuje klas Tailwinda tak jak div, więc stroke musi wskazać
    // zmienną wprost. Wcześniej był tu `#22c55e` / `#ef4444`, które nie
    // reagowały na jasny motyw.
    const statystyki = readFileSync('app/(app)/statystyki/StatystykiClient.tsx', 'utf8');
    expect(statystyki).toContain('stroke="var(--color-ok-solid)"');
    expect(statystyki).not.toContain('#22c55e');

    const topBar = readFileSync('components/TopBar.tsx', 'utf8');
    expect(topBar).toContain("backgroundColor: 'var(--color-ok-solid)'");
    expect(topBar).not.toContain('#22c55e');
  });
});
