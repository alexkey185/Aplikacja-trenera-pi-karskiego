import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik cichego wejścia na Pulpit trenera (`/dashboard`).
 *
 * Pomiar produkcji (Vercel `Function Invocations`) pokazał dwie rzeczy:
 *
 *  1. `GET /dashboard` robił 14 zapytań do Supabase, w tym CZTERY wywołania
 *     RPC `get_treningi_z_frekwencja` i dwa `GET /rest/v1/zawodnicy`,
 *  2. w 0,7 s po wejściu na Pulpit leciała salwa ~16 wywołań funkcji —
 *     automatyczne prefetche linków (`<Link prefetch>` w pasku bocznym,
 *     w karcie mobilnej, na kartach wydarzeń i na strzałkach okna tygodnia).
 *     Przy `cacheComponents: false` prefetch to PEŁNY render trasy na serwerze
 *     (z jej zapytaniami do bazy), więc każdy taki link kosztował tyle, co
 *     wejście na tamtą stronę.
 *
 * Ten test czyta źródła (vitest chodzi w `node`, bez DOM) i pilnuje obu
 * ustaleń: na Pulpicie wszystkie linki mają `prefetch={false}`, a strona
 * wykonuje jedno RPC i jedno zapytanie o zawodników.
 */

const czytaj = (...czesci: string[]) => readFileSync(join(...czesci), 'utf8');

const STRONY_PULPITU = [
  ['karta „Dzisiaj”', ['app', '(app)', 'dashboard', 'desktop', 'KartaDzisiaj.tsx']],
  ['panel boczny', ['app', '(app)', 'dashboard', 'desktop', 'PanelBocznyDesktop.tsx']],
  ['powitanie', ['app', '(app)', 'dashboard', 'desktop', 'PodsumowanieDniaDesktop.tsx']],
  ['siatka tygodnia', ['app', '(app)', 'dashboard', 'desktop', 'SiatkaTygodnia.tsx']],
  ['stopka mobilna', ['app', '(app)', 'dashboard', 'mobile', 'StopkaMobile.tsx']],
  ['wydarzenie mobilne', ['app', '(app)', 'dashboard', 'mobile', 'WydarzenieMobile.tsx']],
  ['obecność do sprawdzenia', ['components', 'dashboard', 'ObecnoscDoSprawdzenia.tsx']],
] as const;

describe('prefetch na Pulpicie trenera', () => {
  for (const [nazwa, plik] of STRONY_PULPITU) {
    it(`${nazwa}: każdy link ma prefetch={false}`, () => {
      const zrodlo = czytaj(...plik);
      const linki = zrodlo.match(/<Link\b/g) ?? [];
      const wylaczone = zrodlo.match(/prefetch=\{false\}/g) ?? [];
      expect(linki.length, `${nazwa}: brak linków w pliku?`).toBeGreaterThan(0);
      expect(wylaczone.length, `${nazwa}: link bez prefetch={false}`).toBe(linki.length);
      expect(zrodlo, `${nazwa}: automatyczny prefetch`).not.toContain('prefetch={true}');
    });
  }

  it('nawigacja trenera nie odpala automatycznego prefetchu', () => {
    for (const plik of [
      ['components', 'BottomNav.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'],
    ] as const) {
      const zrodlo = czytaj(...plik);
      expect(zrodlo, plik.join('/')).not.toContain('prefetch={true}');
      expect(zrodlo, plik.join('/')).toContain('prefetch={false}');
    }
    // Arkusz „Więcej” otwiera się WYŁĄCZNIE z dotknięcia użytkownika, więc
    // jego pozycje mogą prefetchować od razu — to już intencja, nie salwa.
    expect(czytaj('components', 'nawigacja', 'PozycjaWiecej.tsx')).toContain('prefetch={true}');
  });

  it('prefetch po intencji leci przez router.prefetch, a nie przez viewport', () => {
    const hook = czytaj('components', 'nawigacja', 'uzycie-prefetch.ts');
    expect(hook).toContain('router.prefetch(href)');
    for (const plik of [
      ['components', 'BottomNav.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'],
      ['components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'],
    ] as const) {
      const zrodlo = czytaj(...plik);
      expect(zrodlo, plik.join('/')).toContain('usePrefetchTrasy()');
      expect(zrodlo, plik.join('/')).toContain('onPointerEnter');
    }
  });
});

describe('zapytania Pulpitu po scaleniu', () => {
  const pulpitPage = czytaj('app', '(app)', 'dashboard', 'page.tsx');

  it('RPC `get_treningi_z_frekwencja` idzie JEDNYM wywołaniem', () => {
    expect(pulpitPage.match(/rpc\('get_treningi_z_frekwencja'/g)).toHaveLength(1);
    expect(pulpitPage).toContain('scalonyZakres(');
    expect(pulpitPage).toContain('podzielTreningi(');
  });

  it('`zawodnicy` czytane jest raz — liczniki ogłoszeń dostają gotową listę id', () => {
    expect(pulpitPage.match(/from\('zawodnicy'\)/g)).toHaveLength(1);
    // Mapa `druzyna_id → id zawodników` idzie do liczników wyświetleń, żeby
    // `rodziceDruzyny()` nie pytało o `zawodnicy` po raz drugi.
    expect(pulpitPage).toContain('licznikiWyswietlen(aktywneKadry, zawodnicyDruzyny)');
    const odbiorcy = czytaj('lib', 'ogloszenia-odbiorcy.ts');
    expect(odbiorcy).toContain('rodziceZawodnikow(');
    expect(odbiorcy).toContain('zawodnicyDruzyny?.get(');
  });

  it('ogłoszenia jadą w rundzie 2, a liczniki równolegle z frekwencją wydarzeń', () => {
    expect(pulpitPage.match(/from\('ogloszenia'\)/g)).toHaveLength(1);
    // Ogłoszenia są w tym samym `Promise.all` co RPC (mają tylko listę drużyn).
    const rundaRpc = pulpitPage.slice(
      pulpitPage.indexOf('const [treningiRes'),
      pulpitPage.indexOf('// Rocznik drużyny per wydarzenie'),
    );
    expect(rundaRpc).toContain('zapytanieOgloszen');
    // Frekwencja wydarzeń i liczniki ogłoszeń — jedno `Promise.all`, nie dwie rundy.
    const rundaFrekwencji = pulpitPage.slice(
      pulpitPage.indexOf('const [wpisyWydarzen, wyswietlenia]'),
      pulpitPage.indexOf('// Termin wydarzenia decyduje'),
    );
    expect(rundaFrekwencji).toContain('getWpisyFrekwencji(idsPigulek)');
    expect(rundaFrekwencji).toContain('licznikiWyswietlen(');
  });
});
