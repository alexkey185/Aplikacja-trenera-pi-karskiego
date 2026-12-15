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

  it('wolny dzień to niski wiersz z przerywaną ramką i dopiskiem „wolne” po lewej', () => {
    expect(tydzien).toContain(
      'flex items-center justify-start gap-3 border border-dashed border-line rounded-xl px-3.5 py-2',
    );
    expect(tydzien).toMatch(/>\s*wolne\s*</);
    // „wolne” nie może być wypychane na prawą krawędź — tam stoi FAB.
    expect(tydzien).not.toContain('ml-auto text-[11px] font-semibold text-fg-muted');
  });

  it('mobilny tydzień nie ma wiersza nawigacji ze strzałkami ani zakresu dat', () => {
    const kod = bezKomentarzy(tydzien);

    expect(kod).not.toContain('Poprzedni tydzień');
    expect(kod).not.toContain('Następny tydzień');
    expect(kod).not.toContain('Wróć do bieżącego');
    expect(kod).not.toContain('ChevronLeft');
    expect(kod).not.toContain('ChevronRight');
    expect(kod).not.toContain('/dashboard?w=');
    expect(kod).not.toContain('prevWeek');
    expect(kod).not.toContain('nextWeek');
    expect(kod).not.toContain('jestWTygodniu');
    expect(kod).not.toContain('pierwszyDzien');
    expect(kod).not.toContain('ostatniDzien');

    // Karta „Dziś” jest pierwszym elementem harmonogramu — bez wiersza nad nią.
    const odReturn = kod.indexOf('return (');
    const pierwszaSekcja = kod.indexOf('<section');
    expect(odReturn).toBeGreaterThan(-1);
    expect(pierwszaSekcja).toBeGreaterThan(odReturn);
    expect(kod.slice(odReturn, pierwszaSekcja)).not.toContain('<div');
  });

  it('strona liczy mobilny tydzień zawsze od bieżącego poniedziałku', () => {
    const pulpit = bezKomentarzy(czytaj('app', '(app)', 'dashboard', 'page.tsx'));

    expect(pulpit).toContain('const poniedzialek = getMonday(teraz);');
    expect(pulpit).not.toContain('getMonday(parseISO(params.w))');
    // `?w=` nadal przesuwa wyłącznie okno desktopu.
    expect(pulpit).toMatch(/srodekOkna = params\.w/);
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

    expect(kod).toContain('h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-1 p-1');
    expect(kod).toContain('object-contain');
    expect(kod).toContain('powitanieTrenera(imieTrenera, false)');
    expect(kod).toContain('druzyna?.logoUrl');
    expect(kod).toContain("return litery || 'T.'");
    expect(kod).not.toContain('Logo');
    expect(kod).not.toContain('formatLiczbeWydarzen');
    expect(kod).not.toContain('CalendarDays');
  });

  it('herb pochodzi z logo_url aktywnej drużyny, a gdy jej brak — z pierwszej drużyny z logo', () => {
    const pulpit = bezKomentarzy(
      czytaj('app', '(app)', 'dashboard', 'page.tsx'),
    );

    expect(pulpit).toContain('activeDruzyna?.logo_url ||');
    expect(pulpit).toContain(
      'druzyny.find((druzyna) => Boolean(druzyna.logo_url))?.logo_url ||',
    );
    expect(pulpit).toContain('logoUrl: logoPulpitu');
  });

  it('górny pasek z logo i selektorem drużyny znika tylko na mobilnym Pulpicie', () => {
    const pulpit = bezKomentarzy(
      czytaj('app', '(app)', 'dashboard', 'page.tsx'),
    );

    expect(pulpit).toMatch(/<header className="[^"]*\bhidden\b[^"]*\bmd:block\b[^"]*">/);
    // Pozostałe ekrany drużyny nadal dostają TopBar w nagłówku.
    const kadra = czytaj('app', '(app)', 'kadra', 'page.tsx');
    expect(kadra).toMatch(/actions=\{<TopBar druzyny=\{druzyny\}/);
  });
});
