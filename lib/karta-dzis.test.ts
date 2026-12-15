import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik nowego mobilnego harmonogramu tygodnia (`TydzienMobile.tsx`,
 * `WydarzenieMobile.tsx`, `PodsumowanieDniaMobile.tsx`).
 *
 * Vitest chodzi w środowisku `node`, bez DOM — pilnujemy więc układu klas,
 * użycia wspólnych helperów i tokenów motywu zamiast renderu.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const tydzien = czytaj('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx');
const wydarzenie = czytaj(
  'app',
  '(app)',
  'dashboard',
  'mobile',
  'WydarzenieMobile.tsx',
);
const podsumowanie = czytaj(
  'app',
  '(app)',
  'dashboard',
  'mobile',
  'PodsumowanieDniaMobile.tsx',
);

describe('karta „Dziś” na pulpicie mobilnym', () => {
  it('ma zieloną ramkę border-2 i zielony pasek z „Dziś” oraz datą', () => {
    expect(tydzien).toMatch(/border-2 border-ok/);
    expect(tydzien).toMatch(/bg-gradient-to-br from-ok to-ok-strong/);
    expect(tydzien).toMatch(/<h2[^>]*>Dziś<\/h2>/);
    expect(tydzien).toContain('formatDzienDlugoPL(dzisISO)');
    expect(tydzien).not.toMatch(/\b(?:bg|text|border|shadow)-(?:green|emerald)-\d{3}/);
  });

  it('wydarzenia dnia są rozdzielone separatorem i korzystają ze wspólnego wiersza', () => {
    expect(tydzien).toMatch(/divide-y divide-line/);
    expect(tydzien).toMatch(
      /<WydarzenieMobile[\s\S]*?podsumowanie=\{pigulki\[trening\.id\]\}/,
    );
    expect(tydzien).toContain('isEventStartPassed(trening.data, trening.godzina, teraz)');
    expect(tydzien).toContain('<WydarzenieMobile');
  });

  it('pozostałe dni mają dwie kolumny: kafelek w-12 i osobne karty wydarzeń', () => {
    expect(tydzien).toMatch(/grid-cols-\[3rem_minmax\(0,1fr\)\]/);
    expect(tydzien).toContain('w-12');
    expect(tydzien).toContain('rounded-2xl');
    expect(tydzien).toContain('najblizszy');
    expect(tydzien).toMatch(/border-2 border-ok\/60/);
  });

  it('wolny dzień to niski wiersz z przerywaną ramką i dopiskiem „wolne”', () => {
    expect(tydzien).toContain(
      'border border-dashed border-line rounded-xl px-3.5 py-2',
    );
    expect(tydzien).toMatch(/>\s*wolne\s*</);
  });
});

describe('wiersz wydarzenia i pigułka obecności', () => {
  it('pokazuje pasek drużyny, godzinę, tytuł, rocznik, miejsce i status', () => {
    expect(wydarzenie).toContain('getKolorDruzyny(trening.druzyna_kolor)');
    expect(wydarzenie).toContain('trening.godzina.slice(0, 5)');
    expect(wydarzenie).toMatch(/font-extrabold[^"]*tabular-nums/);
    expect(wydarzenie).toContain('formatTypWydarzenia(trening.typ)');
    expect(wydarzenie).toContain('getKolorBadge(');
    expect(wydarzenie).toContain('{trening.miejsce &&');
    expect(wydarzenie).toContain('zakończony');
    expect(wydarzenie).toContain("linkObecnosci(trening.id, 'pulpit')");
    expect(wydarzenie).not.toContain('flex-wrap');
  });

  it('status miejsca nie ucina etykiety „zakończony” wielokropkiem', () => {
    expect(wydarzenie).toMatch(
      /<span className="min-w-0 truncate">\{trening\.miejsce\}<\/span>/,
    );
    expect(wydarzenie).toMatch(
      /className="flex-shrink-0 whitespace-nowrap[^"]*">\s*zakończony/,
    );
  });

  it('ma trzy stany: zakończone, deklaracje przed startem i sama kadra', () => {
    expect(wydarzenie).toContain('symbol="✓"');
    expect(wydarzenie).toContain('symbol="✕"');
    expect(wydarzenie).toContain('symbol="?"');
    expect(wydarzenie).toContain('{kadra} zaw.');
    expect(wydarzenie).toContain('zakonczone ? [] : [`${bezOdpowiedzi} bez odpowiedzi`]');
    expect(wydarzenie).toContain('bg-ok/15 text-ok-soft');
    expect(wydarzenie).toContain('bg-danger/15 text-danger-soft');
    expect(wydarzenie).toContain('bg-overlay-2 text-fg-soft');
    expect(wydarzenie).toContain('role="img"');
    expect(wydarzenie).toContain('aria-label={`Frekwencja: ${opis}`}');
  });
});

describe('kompaktowy nagłówek powitania', () => {
  it('to niski wiersz z kwadratem herbu i powitaniem bez wykrzyknika', () => {
    const kod = bezKomentarzy(podsumowanie);

    expect(kod).toContain('h-11 w-11');
    expect(kod).toContain('rounded-2xl');
    expect(kod).toContain('powitanieTrenera(imieTrenera, false)');
    expect(kod).toContain('druzyna?.logoUrl');
    expect(kod).toContain("return litery || 'T.'");
    expect(kod).not.toContain('Logo');
    expect(kod).not.toContain('formatLiczbeWydarzen');
    expect(kod).not.toContain('CalendarDays');
  });
});
