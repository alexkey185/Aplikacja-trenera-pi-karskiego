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
    expect(tydzien).toContain('formatDzienNaglowekPL(dzisISO)');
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

  it('data jest nagłówkiem nad pełnowymiarowymi kartami — bez bocznej plakietki', () => {
    expect(tydzien).toMatch(
      /<h3 className="mb-1\.5 px-1 text-xs font-bold uppercase tracking-wide text-fg-muted">/,
    );
    expect(tydzien).toContain('{formatDzienNaglowekPL(iso)}');
    expect(tydzien).not.toContain('grid-cols-[3rem_minmax(0,1fr)]');
    expect(tydzien).not.toContain('w-12');
    expect(tydzien).not.toContain('najblizszy');
    expect(tydzien).toContain('rounded-2xl border border-line bg-surface-1 px-2.5 py-2.5');
  });

  it('wolny dzień to Wariant B: nagłówek daty i niski pasek z samym „wolne”', () => {
    expect(tydzien).toMatch(
      /<div className="flex items-center rounded-xl border border-line bg-surface-2 px-3\.5 py-2">\s*<span className="text-xs font-bold tracking-wide text-fg-muted">wolne<\/span>\s*<\/div>/,
    );
    expect(tydzien).toMatch(/>\s*wolne\s*</);
    expect(tydzien).not.toContain('h-px flex-1 bg-line');
    expect(tydzien).not.toContain('Brak zaplanowanych zajęć');
    expect(tydzien).not.toContain('border-dashed');
    expect(tydzien).not.toMatch(/text-ok[^`"]*>wolne/);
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

  it('strona liczy mobilne okno zawsze od dzisiaj przez 4 kolejne dni', () => {
    const pulpit = bezKomentarzy(czytaj('app', '(app)', 'dashboard', 'page.tsx'));

    expect(pulpit).toContain('const dniMobile = dniPulpituMobilnego(dzisStr);');
    expect(pulpit).not.toContain('getMonday');
    // `?w=` nadal przesuwa wyłącznie okno desktopu.
    expect(pulpit).toMatch(/srodekOkna = params\.w/);
    expect(pulpit).toMatch(/<DashboardAndroid[\s\S]*?dniISO=\{dniMobile\}/);
    expect(pulpit).toMatch(/<DashboardIos[\s\S]*?dniISO=\{dniMobile\}/);
  });
});

describe('wiersz wydarzenia i pigułka obecności', () => {
  it('pokazuje pasek drużyny, godzinę, tytuł, rocznik, drugą linię i strzałkę', () => {
    expect(wydarzenie).toContain('getKolorDruzyny(trening.druzyna_kolor)');
    expect(wydarzenie).toContain('trening.godzina.slice(0, 5)');
    expect(wydarzenie).toMatch(/font-extrabold[^"]*tabular-nums/);
    expect(wydarzenie).toContain('const tytul = formatTypWydarzenia(trening.typ);');
    expect(wydarzenie).not.toContain('vs.');
    expect(wydarzenie).toContain('getKolorBadge(');
    expect(wydarzenie).toContain('miejsce ?');
    expect(wydarzenie).toContain("zakonczone ? 'zakończony' : null");
    expect(wydarzenie).toContain('aria-label={opisDlaCzytnika}');
    expect(wydarzenie).toContain("linkObecnosci(trening.id, 'pulpit')");
    expect(wydarzenie).not.toContain('flex-wrap');
    // Wyszarzenie po czasie nie blokuje klikalności — link zostaje.
    expect(wydarzenie).toContain("zakonczone ? 'opacity-60' : ''");
  });

  it('nie pokazuje napisu „zakończony” — miejsce ma pełną szerokość, a brak miejsca nie tworzy pustej linii', () => {
    expect(wydarzenie).not.toMatch(/>\s*zakończony\s*</);
    expect(wydarzenie).not.toContain('whitespace-nowrap');
    expect(wydarzenie).toContain(
      '<span className="block min-w-0 truncate text-[11px] leading-tight text-fg-muted">',
    );
    expect(wydarzenie).toContain(') : miejsce ? (');
    expect(wydarzenie).toContain(') : null}');
  });

  it('pigułka to wspólny komponent z samymi liczbami w trzech równych segmentach', () => {
    expect(wydarzenie).toContain('<PigulkaFrekwencji podsumowanie={podsumowanie} />');
    expect(wydarzenie).not.toContain('PigulkaObecnosciMobile');
    expect(wydarzenie).not.toContain('symbol=');
    expect(wydarzenie).not.toContain('✓');
    expect(wydarzenie).not.toContain('✕');
    expect(wydarzenie).not.toMatch(/symbol="\?/);
  });

  it('mecz i sparing mają szary znacznik D/W oraz rywala w drugiej linii', () => {
    expect(wydarzenie).toContain('oznaczenieMeczu(trening)');
    expect(wydarzenie).toContain(
      'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line bg-surface-2 text-[10px] font-bold text-fg-muted',
    );
    expect(wydarzenie).toContain('aria-label={mecz.opis}');
    expect(wydarzenie).toContain('title={mecz.opis}');
    expect(wydarzenie).toContain('{mecz.skrot}');
    expect(wydarzenie).toContain(
      '<span className="min-w-0 truncate text-xs text-fg-muted">{mecz.etykieta}</span>',
    );
    expect(wydarzenie).not.toMatch(/\b(?:bg|text|border)-(?:green|amber|emerald|zinc|slate|gray)-\d{3}/);
  });
});

describe('kompaktowy nagłówek powitania', () => {
  it('to niski wiersz z kwadratem herbu i powitaniem bez wykrzyknika', () => {
    const kod = bezKomentarzy(podsumowanie);

    // Pełne wypełnienie kafelka: bez obramowania, jasnego tła i paddingu —
    // ani herb, ani tarcza `T.` nie mają wokół siebie jasnej obwódki.
    expect(kod).toContain('h-11 w-11 shrink-0 overflow-hidden rounded-2xl');
    expect(kod).not.toContain('border border-line bg-surface-1 p-1');
    expect(kod).not.toContain('object-contain');
    expect(kod).toContain('block h-full w-full object-cover');
    expect(kod).toContain('src="/icons/icon.svg"');
    expect(kod).toContain('powitanieTrenera(imieTrenera, false)');
    expect(kod).toContain('druzyna?.logoUrl');
    expect(kod).not.toContain('monogramDruzyny');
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
