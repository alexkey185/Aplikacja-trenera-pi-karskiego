import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik cache shella startowego `/start` w service workerze.
 *
 * Incydent (iPhone PWA): po kliknięciu ikony zamiast splashu wyrenderował się
 * surowy payload RSC (`:HL[…] 1:[["children",{"s":"start"…]]`).
 *
 * Mechanizm: `public/sw.js` rozpoznawał `/start` po samym `pathname`, a router
 * Nexta pobiera ten sam adres jako payload RSC (`?_rsc=…`, nagłówki `RSC`
 * i `Next-Router-Prefetch`, `Content-Type: text/x-component`). Odpowiedź
 * z statusem 200 lądowała w cache pod kluczem `'/start'` (bez query), więc
 * kolejna nawigacja dostawała lot RSC zamiast HTML-a.
 *
 * Test pilnuje trzech warunków naprawy:
 *  1. blok `/start` obsługuje wyłącznie nawigacje dokumentu,
 *  2. do cache trafia wyłącznie odpowiedź `text/html`,
 *  3. `CACHE_NAME` jest podbite (v15), więc zatruty cache v14 znika
 *     w `activate` — plus wpis RSC nigdy nie jest serwowany z cache.
 */

const KORZEN = process.cwd();
const sw = () => readFileSync(join(KORZEN, 'public', 'sw.js'), 'utf8');

/**
 * Źródło bez komentarzy — komentarze w `sw.js` cytują nazwy nagłówków
 * (`RSC`, `Next-Router-Prefetch`) i mówią, czego w kodzie NIE ma.
 * Najpierw linie `//`, potem bloki: kolejność ma znaczenie ( `/*` bywa
 * w środku komentarza liniowego).
 */
function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Ciało funkcji od `function nazwa` do pierwszej zamykającej klamry. */
function cialoFunkcji(kod: string, nazwa: string): string {
  const start = kod.indexOf(`function ${nazwa}`);
  expect(start, `brak funkcji ${nazwa} w sw.js`).toBeGreaterThan(-1);
  const cialo = kod.slice(start);
  return cialo.slice(0, cialo.indexOf('\n}'));
}

/** Blok `if (url.pathname === '/start') { … }` do początku obsługi nawigacji. */
function blokStartu(kod: string): string {
  const start = kod.indexOf("if (url.pathname === '/start')");
  expect(start, "brak bloku /start w sw.js").toBeGreaterThan(-1);
  const koniec = kod.indexOf("if (request.mode === 'navigate')", start);
  expect(koniec, 'blok /start musi kończyć się przed obsługą nawigacji').toBeGreaterThan(start);
  return kod.slice(start, koniec);
}

describe('service worker: cache shella /start tylko dla dokumentu HTML', () => {
  it('blok /start obsługuje wyłącznie nawigacje dokumentu', () => {
    const blok = blokStartu(bezKomentarzy(sw()));

    // Strażnik musi stać PRZED jakimkolwiek dostępem do cache — inaczej
    // żądanie RSC znów trafi do `caches.match`/`cache.put`.
    const straznik = blok.indexOf('czyDokumentStartu(request, url)');
    expect(straznik).toBeGreaterThan(-1);
    expect(straznik).toBeLessThan(blok.indexOf('caches.match'));
    expect(straznik).toBeLessThan(blok.indexOf("cache.put('/start'"));

    // Odrzucenie = brak `respondWith`, czyli żądanie idzie prosto do sieci.
    expect(blok.slice(Math.max(0, straznik - 12), straznik)).toContain('if (!');
  });

  it('rozpoznaje payload RSC po trybie, query i nagłówkach routera', () => {
    const cialo = cialoFunkcji(bezKomentarzy(sw()), 'czyDokumentStartu');

    expect(cialo).toContain("request.mode !== 'navigate'");
    expect(cialo).toContain("url.searchParams.has('_rsc')");
    expect(cialo).toContain("request.headers.get('RSC')");
    expect(cialo).toContain("request.headers.get('Next-Router-Prefetch')");

    // Każdy z czterech warunków musi kończyć się `return false`.
    expect(cialo.match(/return false;/g)?.length).toBe(4);
  });

  it('do cache trafia tylko odpowiedź 2xx z Content-Type text/html', () => {
    const kod = bezKomentarzy(sw());

    // Sam status 200 nie wystarcza: lot RSC to też 200, ale `text/x-component`.
    expect(kod).not.toContain('response.status === 200');
    expect(kod).toMatch(
      /if \(czyHtml\(response\)\) \{\s*const responseClone = response\.clone\(\);\s*caches\.open\(CACHE_NAME\)\.then\(\(cache\) => cache\.put\('\/start', responseClone\)\);/,
    );

    // Jedno miejsce zapisu pod kluczem '/start' — bez rozgałęzień.
    expect(kod.match(/cache\.put\('\/start'/g)?.length).toBe(1);

    const cialo = cialoFunkcji(kod, 'czyHtml');
    expect(cialo).toContain('response.ok');
    expect(cialo).toContain("response.headers.get('content-type')");
    expect(cialo).toContain("includes('text/html')");
  });

  it('zatruty wpis (RSC) nie jest serwowany — kasujemy go i idziemy do sieci', () => {
    const blok = blokStartu(bezKomentarzy(sw()));
    const odczyt = blok.slice(blok.indexOf("caches.match('/start'"));

    expect(odczyt).toContain('if (!czyHtml(cached))');
    expect(odczyt).toContain("cache.delete('/start')");
    // Kasowanie i fallback do sieci muszą być PRZED oddaniem `cached`.
    expect(odczyt.indexOf('if (!czyHtml(cached))')).toBeLessThan(odczyt.indexOf('return cached'));
  });

  it('CACHE_NAME podbite do v15, więc zatruty cache v14 znika w activate', () => {
    const zrodlo = sw();

    expect(zrodlo).toMatch(/CACHE_NAME = 'talent-static-v15'/);
    const wersja = Number(zrodlo.match(/CACHE_NAME = 'talent-static-v(\d+)'/)?.[1]);
    expect(wersja).toBeGreaterThanOrEqual(15);
  });
});
