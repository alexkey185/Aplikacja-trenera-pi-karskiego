import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik „pierwsze tapnięcie działa” w dolnej nawigacji.
 *
 * Zgłoszenie: wrażenie podwójnego klikania w dolnym pasku — pigułka
 * przeskakiwała dopiero po odpowiedzi serwera, a tap w ramkę kapsuły
 * (6 px paddingu) nie robił nic. Test pilnuje kompletu poprawek:
 *
 *  1. optymistyczne `pendingHref` z bezpiecznikiem 4 s (`useOptymistycznyWybor`),
 *  2. prefetch po sygnale intencji (`prefetch={false}` + `router.prefetch()` na
 *     `pointerenter`/`pointerdown`/`focus`) — patrz `uzycie-prefetch.ts`,
 *  3. natychmiastowy sygnał dotyku (`active:scale`) bez `transition-all`,
 *  4. tap w ramkę kapsuły trafia w najbliższą zakładkę,
 *  5. każdy link wypełnia swój slot (`h-full w-full`).
 *
 * Punkt 2 zmienił się świadomie: do pomiaru produkcji (`GET /dashboard`)
 * zakładki miały `prefetch={true}`, co po wejściu na Pulpit odpalało salwę
 * ~16 wywołań funkcji serverless (po 2–3 na trasę). Arkusz „Więcej” nadal ma
 * jawny prefetch — otwiera się wyłącznie z dotknięcia użytkownika.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(...czesci), 'utf8').replace(/\r\n/g, '\n');
const bezKomentarzy = (zrodlo: string) =>
  zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const android = () => czytaj('components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx');
const ios = () => czytaj('components', 'nawigacja', 'MobilnaNawigacjaIos.tsx');
const wiecej = () => czytaj('components', 'nawigacja', 'PozycjaWiecej.tsx');
const rodzic = () => czytaj('components', 'RodzicBottomNav.tsx');
const hook = () => czytaj('components', 'nawigacja', 'uzycie-wyboru.ts');
const kapsula = () => czytaj('components', 'nawigacja', 'kapsula.ts');

describe('optymistyczne podświetlenie zakładki (pendingHref)', () => {
  it('ustawia stan na pointerdown i pamięta ścieżkę wyboru', () => {
    const kod = bezKomentarzy(hook());
    expect(kod).toContain('const [pendingHref, setPendingHref] = useState<WyborZakladki | null>(null)');
    expect(kod).toContain('pendingHref.sciezka === sciezka ? pendingHref.href : null');
    expect(kod).toContain('ustawPending');
  });

  it('ma bezpiecznik 4 s, gdy nawigacja zostanie przerwana', () => {
    const kod = bezKomentarzy(hook());
    expect(kod).toContain('export const CZAS_BEZPIECZNIKA_WYBORU_MS = 4000');
    expect(kod).toContain('setTimeout(() => setPendingHref(null), CZAS_BEZPIECZNIKA_WYBORU_MS)');
    expect(kod).toContain('clearTimeout(bezpiecznik)');
  });

  it('korzysta z niego zarówno pasek trenera, jak i pasek rodzica', () => {
    expect(bezKomentarzy(czytaj('components', 'nawigacja', 'uzycie-nawigacji.ts'))).toContain(
      'useOptymistycznyWybor(pathname)',
    );
    expect(bezKomentarzy(rodzic())).toContain('useOptymistycznyWybor(pathname)');
    // Rodzic nie trzyma już własnej, drugiej kopii stanu wyboru.
    expect(bezKomentarzy(rodzic())).not.toContain('useState<{ href: string');
  });
});

describe('każda zakładka kapsuły', () => {
  for (const [nazwa, zrodlo] of [
    ['android', android()],
    ['ios', ios()],
    ['rodzic', rodzic()],
  ] as const) {
    it(`${nazwa}: ma pełny slot i sygnał dotyku`, () => {
      const kod = bezKomentarzy(zrodlo);
      expect(kod, nazwa).toContain('flex h-full min-h-[48px] w-full');
      expect(kod, nazwa).toContain('active:scale-[0.96]');
      expect(kod, nazwa).toContain('transition-colors transition-transform');
      expect(kod, nazwa).not.toContain('transition-all');
      expect(kod, nazwa).toContain('touch-manipulation');
      expect(kod, nazwa).toContain('data-zakladka-kapsuly=""');
    });

    it(`${nazwa}: ramka kapsuły trafia w najbliższą zakładkę`, () => {
      const kod = bezKomentarzy(zrodlo);
      expect(kod, nazwa).toContain('ramkaKapsulyPointerDown(zdarzenie,');
      expect(kod, nazwa).toContain('onClick={trafienieWRamkeKapsuly}');
    });
  }

  it('nawigacja trenera prefetchuje DOPIERO po sygnale intencji, nie na wejściu w viewport', () => {
    // Pomiar produkcji (`GET /dashboard`): `prefetch={true}` w pasku bocznym
    // i kapsule odpalał w pierwszej sekundzie salwę ~16 wywołań funkcji
    // (po 2–3 na trasę), które wybudzały zimne funkcje serverless.
    // Zakładki trenera mają więc `prefetch={false}`, a trasę dogrzewa
    // `router.prefetch()` wołane na `pointerenter` / `pointerdown` / `focus`.
    for (const [nazwa, zrodlo] of [
      ['android', android()],
      ['ios', ios()],
      ['sidebar', czytaj('components', 'BottomNav.tsx')],
    ] as const) {
      const kod = bezKomentarzy(zrodlo);
      expect(kod, nazwa).not.toContain('prefetch={true}');
      expect(kod, nazwa).toContain('prefetch={false}');
      expect(kod, nazwa).toContain('usePrefetchTrasy()');
      expect(kod, nazwa).toContain('prefetchujTrase(');
      expect(kod, nazwa).toContain('onPointerEnter');
      expect(kod, nazwa).toContain('onFocus');
    }

    // Sam hook robi to, co obiecuje: `router.prefetch()` na żądanie.
    const hookPrefetch = bezKomentarzy(
      czytaj('components', 'nawigacja', 'uzycie-prefetch.ts'),
    );
    expect(hookPrefetch).toContain('useRouter()');
    expect(hookPrefetch).toContain('router.prefetch(href)');
    expect(hookPrefetch).toContain("'use client'");
  });

  it('panel rodzica zostaje z jawnym prefetchem (nie ma wersji desktopowej, więc nie dubluje)', () => {
    const kod = bezKomentarzy(rodzic());
    expect(kod).toContain('prefetch={true}');
    expect(kod).not.toContain('prefetch={false}');
  });

  it('przycisk „Więcej” jest 1:1 z zakładkami i otwiera arkusz jednym klikiem', () => {
    const kod = bezKomentarzy(wiecej());
    expect(kod).toContain('data-zakladka-kapsuly=""');
    expect(kod).toContain('active:scale-[0.96]');
    expect(kod).toContain('onClick={przelacz}');
    // Żadnej logiki zależnej od hovera/fokusu przy otwieraniu arkusza.
    expect(kod).not.toContain('onMouseEnter');
    expect(kod).not.toContain('group-hover');
    // Pozycje w arkuszu też mają prefetch.
    expect(kod).toContain('prefetch={true}');
  });
});

describe('kapsuła: brak martwych stref', () => {
  it('najbliższa zakładka liczona po środku kafla', () => {
    const kod = bezKomentarzy(kapsula());
    expect(kod).toContain('getBoundingClientRect()');
    expect(kod).toContain('ramka.left + ramka.width / 2');
    expect(kod).toContain('Number.POSITIVE_INFINITY');
  });

  it('tap w samą zakładkę nie jest dublowany przez handler ramki', () => {
    const kod = bezKomentarzy(kapsula());
    expect(kod).toContain('if (trafionoWZakladke(zdarzenie)) return;');
    expect(kod).toContain('?.click()');
  });

  it('zdarzenia spoza DOM kapsuły (portal arkusza „Więcej”) nie są przepinane na zakładki', () => {
    // Portal wisi w `document.body`, ale w drzewie Reacta jest dzieckiem
    // `<nav>`, więc `onClick`/`onPointerDown` kapsuły dostają jego zdarzenia.
    // Bez bramki `pojemnik.contains(target)` tapnięcie „Sezon” w arkuszu
    // klikało najbliższą zakładkę kapsuły i kończyło się złą trasą.
    const kod = bezKomentarzy(kapsula());
    expect(kod).toContain('function zdarzenieZKapsuly(');
    expect(kod).toContain('cel instanceof Node && pojemnik.contains(cel)');
    expect(kod).toContain('if (!zdarzenieZKapsuly(zdarzenie.currentTarget, zdarzenie)) return;');
    // Bramka stoi w obu handlerach: `onClick` i `onPointerDown`.
    expect(kod.match(/zdarzenieZKapsuly\(zdarzenie\.currentTarget, zdarzenie\)/g)).toHaveLength(2);
  });
});
