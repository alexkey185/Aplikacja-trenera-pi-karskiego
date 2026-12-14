import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik karty „Dziś” w mobilnej liście dni (`mobile/TydzienMobile.tsx`).
 *
 * Trener zgłosił, że dzisiejszy dzień ginął w liście identycznych, szarych
 * wierszy — w środę trzeba było wypatrywać go w połowie ekranu. Karta ma być
 * jedynym mocnym punktem zaczepienia: zielony nagłówek z datą, etykietą
 * „Dziś” i liczbą wydarzeń, a pod nim lista na neutralnym tle.
 *
 * Test czyta źródło, bo vitest chodzi w środowisku `node`, bez DOM — a chodzi
 * o układ klas (tokeny motywu, separator, cel dotyku), nie o render. Ten sam
 * mechanizm pilnuje reszty pulpitu w `lib/pulpit-liczniki.test.ts`.
 */

const zrodlo = readFileSync(
  join('app', '(app)', 'dashboard', 'mobile', 'TydzienMobile.tsx'),
  'utf8',
).replace(/\r\n/g, '\n');

const startDzis = zrodlo.indexOf('if (isToday)');
const startInne = zrodlo.indexOf(
  'return (\n            <div key={iso} className="rounded-2xl border border-line',
);

/** Wyłącznie gałąź dzisiejszego dnia — reszta listy ma wyglądać jak dotąd. */
const kartaDzis = zrodlo.slice(startDzis, startInne);
/** Pozostałe dni: szary wiersz z kafelkami wydarzeń (bez zielonego akcentu). */
const pozostaleDni = zrodlo.slice(startInne);

describe('karta „Dziś” na pulpicie mobilnym', () => {
  it('odcina się od listy ramką akcentową i cieniem', () => {
    expect(startDzis).toBeGreaterThan(-1);
    expect(startInne).toBeGreaterThan(startDzis);
    // Ramka i cień z tokenów (`ok`), nie z palety Tailwinda: w jasnym motywie
    // `--color-ok` jest ciemną zielenią, w ciemnym — jasną, więc akcent jest
    // widoczny w obu. `overflow-hidden` przycina nagłówek do zaokrągleń.
    expect(kartaDzis).toMatch(/overflow-hidden rounded-2xl border border-ok\/\d+/);
    expect(kartaDzis).toMatch(/shadow-lg shadow-ok\/\d+/);
    expect(kartaDzis).toMatch(/bg-surface-1/);
    // Żadnych literalnych zieleni z palety Tailwinda.
    expect(kartaDzis).not.toMatch(/\b(?:bg|text|border|shadow)-(?:green|emerald)-\d{3}/);
  });

  it('nagłówek stoi na akcencie, a jego tekst jest czytelny w obu motywach', () => {
    expect(kartaDzis).toMatch(/bg-gradient-to-br from-ok to-ok-strong/);
    // Plakietka dnia: tło karty + `fg`. W jasnym motywie biała plakietka
    // z grafitowym numerem, w ciemnym ciemna z białym — w obu > 10:1.
    expect(kartaDzis).toMatch(/rounded-xl bg-surface-1 text-fg/);
    // Etykieta i pigułka biorą kolor wnętrza karty, nie `fg`: na ciemnej
    // zieleni jasnego motywu `fg` dawał 3:1. Pigułka jest półprzezroczysta.
    expect(kartaDzis).toMatch(/text-sm font-black uppercase tracking-widest text-surface-1/);
    expect(kartaDzis).toMatch(/rounded-full bg-overlay-3[^"]*text-surface-1/);
    // Etykieta mówi „Dziś”, a nie tylko „dzień tygodnia jak każdy inny”.
    expect(kartaDzis).toMatch(/>\s*Dziś\s*</);
  });

  it('liczbę wydarzeń odmienia wspólny helper, a dzień wolny kończy kartę', () => {
    // „1 wydarzenie”, „3 wydarzenia”, „5 wydarzeń” — nie „1 wydarzenia”.
    expect(kartaDzis).toMatch(/formatLiczbeWydarzen\(wydarzenia\.length\)/);
    expect(kartaDzis).toMatch(/'wolne'/);
    // Brak wydarzeń = sama zielona belka; lista pojawia się warunkowo, więc
    // karta nie rośnie w pionie o pusty kontener.
    expect(kartaDzis).toMatch(/\{wydarzenia\.length > 0 && \(\s*<div className="divide-y divide-line">/);
  });

  it('wydarzenia leżą na powierzchni karty i są rozdzielone separatorem', () => {
    // Kafelek w kafelku przy trzech wydarzeniach zamieniałby kartę w stos
    // pudełek, a kolor drużyny na zieleni traciłby kontrast.
    expect(kartaDzis).toMatch(/divide-y divide-line/);
    expect(kartaDzis).not.toMatch(/border-l-4/);
    expect(kartaDzis).not.toMatch(/bg-surface-0/);
  });

  it('wiersz ma cel dotyku 44 px, jedną linię i nie ścina pigułki frekwencji', () => {
    expect(kartaDzis).toMatch(/flex min-h-11 items-center justify-between gap-2 px-3 py-1\.5/);
    expect(kartaDzis).not.toContain('flex-wrap');
    // Tytuł jest jedynym elementem, który się ucina — reszta wiersza jest
    // `shrink-0`, więc długa nazwa rywala nie wypycha liczb.
    expect(kartaDzis).toMatch(/min-w-0 flex-1 truncate/);
    expect(kartaDzis).toMatch(/w-11 flex-shrink-0 text-\[13px\] font-bold tabular-nums/);
    expect(kartaDzis).toMatch(/flex shrink-0 items-center gap-1\.5/);
    expect((kartaDzis.match(/flex-shrink-0/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // Plakietka drużyny bez rocznika podpisuje się nazwą — bez limitu
    // szerokości wypchnęłaby pigułkę frekwencji za krawędź karty.
    expect(zrodlo).toMatch(/max-w-\[5\.5rem\] flex-shrink-0 truncate rounded-md border/);
  });

  it('zostawia jedną pigułkę frekwencji na wiersz — bez własnych klas', () => {
    const pigułki = kartaDzis.match(/<PigulkaFrekwencji[^/]*\/>/g) ?? [];
    expect(pigułki).toEqual(['<PigulkaFrekwencji podsumowanie={pigulki[trening.id]} />']);
    expect(kartaDzis).toMatch(/<ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" \/>/);
    // Skrót do obecności nadal niesie miejsce powrotu (test w
    // `lib/obecnosc-ekran.test.ts` pilnuje tego dla całej listy).
    expect(kartaDzis).toMatch(/linkObecnosci\(trening\.id, 'pulpit'\)/);
  });

  it('pozostałe dni tygodnia zostają szarymi wierszami', () => {
    // Bez akcentu: gdyby każdy dzień miał zieloną ramkę, dzisiejszy przestałby
    // być punktem zaczepienia.
    expect(pozostaleDni).not.toMatch(/border-ok/);
    expect(pozostaleDni).not.toMatch(/from-ok/);
    expect(pozostaleDni).toMatch(/border-l-4/);
    expect(pozostaleDni).toMatch(/getKolorBorder\(/);
  });
});
