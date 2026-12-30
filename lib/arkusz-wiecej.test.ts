import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnicy piątej pozycji kapsuły — przycisku „Więcej” i arkusza z Sezonem,
 * Drużynami i Ustawieniami.
 *
 * Kapsuła ma cztery linki i jeden przycisk. Sezon i Drużyny nie miały na
 * telefonie żadnego wejścia poza Pulpitem, a Ustawienia zajmowały piątą
 * zakładkę i ścinały podpisy przy 360 px. Arkusz mieści wszystkie trzy sekcje
 * i chowa się sam po zmianie trasy. Testy czytają źródła, bo te reguły to
 * kontrakt między `dane.ts`, oba warianty kapsuły i arkuszem.
 */

const czytaj = (...czesci: string[]) =>
  readFileSync(join(process.cwd(), ...czesci), 'utf8').replace(/\r\n/g, '\n');

const daneNawigacji = () => czytaj('components', 'nawigacja', 'dane.ts');
const arkusz = () => czytaj('components', 'nawigacja', 'PozycjaWiecej.tsx');
const kapsuly = () => [
  czytaj('components', 'nawigacja', 'MobilnaNawigacjaAndroid.tsx'),
  czytaj('components', 'nawigacja', 'MobilnaNawigacjaIos.tsx'),
];

/**
 * Źródło bez komentarzy. Negatywne asercje muszą patrzeć na kod, bo komentarze
 * w arkuszu tłumaczą, jakich warstw tam NIE ma (`z-[100]` modali itd.).
 */
function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

describe('piąta pozycja kapsuły: przycisk „Więcej” z arkuszem', () => {
  it('kapsuła ma cztery linki, a Sezon, Drużyny, Klub i Ustawienia siedzą w arkuszu', () => {
    const zrodlo = daneNawigacji();

    const kapsula = zrodlo.slice(
      zrodlo.indexOf('export const MOBILNE_POZYCJE'),
      zrodlo.indexOf('WlasciwosciNawigacjiMobilnej'),
    );
    // Cztery zakładki zostają linkami — Ustawienia znikają z kapsuły.
    expect(kapsula).toContain('ITEMS.dashboard');
    expect(kapsula).toContain('ITEMS.squad');
    expect(kapsula).toContain('ITEMS.calendar');
    expect(kapsula).toContain('ITEMS.stats');
    expect(kapsula).not.toContain('ITEMS.settings');
    expect(kapsula).not.toContain('ITEMS.season');
    // Klub nie mieści się w kapsule (5. miejsce ma „Więcej”).
    expect(kapsula).not.toContain('ITEMS.klub');

    const wiecej = zrodlo.slice(
      zrodlo.indexOf('export const WIECEJ_POZYCJE'),
      zrodlo.indexOf('export const MOBILNE_POZYCJE'),
    );
    // Kolejność jak w pasku bocznym: najczęstsza sekcja pierwsza.
    expect(wiecej.indexOf('ITEMS.season')).toBeLessThan(wiecej.indexOf('ITEMS.teams'));
    expect(wiecej.indexOf('ITEMS.teams')).toBeLessThan(wiecej.indexOf('ITEMS.klub'));
    expect(wiecej.indexOf('ITEMS.klub')).toBeLessThan(wiecej.indexOf('ITEMS.settings'));
  });

  it('Klub jest w arkuszu tylko dla kierownika — filtr po `pokazKlub`', () => {
    // Ta sama flaga, którą `BottomNav` filtruje sidebar (`NAV_GROUPS`), więc
    // telefon i desktop nie mogą się rozjechać. Filtr stoi w `dane.ts`
    // (`pozycjeArkuszaWiecej`), a arkusz bierze z niego listę.
    const dane = daneNawigacji();

    expect(dane).toContain('export function pozycjeArkuszaWiecej(pokazKlub: boolean)');
    expect(dane).toContain("pozycja.href !== ITEMS.klub.href");

    const zrodlo = arkusz();
    expect(zrodlo).toContain("import { pozycjeArkuszaWiecej, type WlasciwosciNawigacjiMobilnej } from './dane'");
    expect(zrodlo).toContain('pozycjeArkuszaWiecej(pokazKlub)');
    expect(zrodlo).toContain('pozycje.map');
    expect(zrodlo).not.toContain('WIECEJ_POZYCJE');
  });

  it('obie kapsuły (Android i iOS) montują ten sam przycisk i zostają przy grid-cols-5', () => {
    for (const [platforma, zrodlo] of [
      ['android', kapsuly()[0]],
      ['ios', kapsuly()[1]],
    ] as const) {
      expect(zrodlo, `wariant ${platforma}`).toContain(
        "import { PozycjaWiecej } from './PozycjaWiecej'",
      );
      expect(zrodlo, `wariant ${platforma}`).toContain('<PozycjaWiecej');
      expect(zrodlo, `wariant ${platforma}`).toContain('pokazKlub={pokazKlub}');
      // Piąte miejsce w siatce należy do przycisku — siatka bez zmian.
      expect(zrodlo, `wariant ${platforma}`).toContain('grid-cols-5 items-center gap-0.5');
    }
  });

  it('przycisk jest 1:1 z zakładkami i mówi czytnikowi, że otwiera dialog', () => {
    const zrodlo = arkusz();

    for (const fragment of [
      'aria-label="Więcej"',
      'aria-haspopup="dialog"',
      'aria-expanded={otwarte}',
      'aria-controls={ID_ARKUSZA_WIECEJ}',
      "aria-current={aktywnaWiecej ? 'page' : undefined}",
      'min-h-[48px]',
      'h-[18px] w-[18px]',
      'touch-manipulation',
      '<span className="whitespace-nowrap">Więcej</span>',
      // Aktywna zakładka: tonalna pigułka `.nav-glass-active` z `globals.css`
      // (bez drugiego `backdrop-filter`) i zielony podpis.
      "? 'nav-glass-active text-ok'",
      "'text-fg-muted hover:text-fg active:text-fg'",
    ]) {
      expect(zrodlo, `przycisk „Więcej”: brak ${fragment}`).toContain(fragment);
    }

    // Podpis jest jedynym `span` w przycisku (ikona w `div`), tak jak w linkach.
    expect(zrodlo).toMatch(/<div\n\s+aria-hidden="true"/);
    expect(zrodlo).toContain("export const ID_ARKUSZA_WIECEJ = 'mobile-more-sheet'");
  });

  it('arkusz jest w portalu nad kapsułą, ale pod modalami', () => {
    const zrodlo = arkusz();

    for (const fragment of [
      "'use client'",
      'createPortal',
      'document.body',
      // Tło i arkusz to dwie osobne warstwy portalu: tło nad kapsułą
      // (`z-40`), arkusz nad tłem i nad modalami `z-[60]`.
      'pointer-events-auto fixed inset-0 z-[55]',
      'pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-bottom)+4.75rem)] z-[70]',
      'pointer-events-auto relative flex max-h-[85dvh]',
      'rounded-3xl',
      'overflow-hidden',
      'pb-[calc(1rem_+_var(--safe-bottom))]',
      'min-h-0 flex-1 overflow-y-auto overscroll-contain',
      'role="dialog"',
      'aria-modal="true"',
      'aria-labelledby="mobile-more-tytul"',
      'aria-label="Zamknij menu"',
      'aria-label="Zamknij arkusz"',
      'useModalBack',
      'useModalA11y',
      'useMounted',
    ]) {
      expect(zrodlo, `arkusz: brak ${fragment}`).toContain(fragment);
    }

    // Warstwy: kapsuła `z-40`, karta instalacji PWA `z-[60]`, modale `z-[100]`.
    const kod = bezKomentarzy(zrodlo);
    expect(kod).not.toContain('z-[40]');
    expect(kod).not.toContain('z-[100]');
    expect(kod).not.toContain('z-50');

    // Arkusz nie wisi już na samej dolnej krawędzi ekranu — stoi nad kapsułą,
    // żeby ostatnia pozycja („Ustawienia”) nie była przycięta.
    expect(kod).not.toContain('items-end');
    expect(kod).not.toContain('rounded-t-3xl');
    expect(kod).not.toContain('rounded-b-none');
  });

  it('po zmianie ścieżki stary znacznik otwarcia jest czyszczony jawnym `null`', () => {
    const kod = bezKomentarzy(arkusz());

    // Przyczyna „Więcej → Sezon → Pulpit”: znacznik zostawał na `/dashboard`
    // po przejściu na `/sezon`, a powrót na Pulpit znów spełniał
    // `otwarteNaSciezce === sciezka` — arkusz wyskakiwał sam. Efekt musi
    // czyścić nieaktualny znacznik jawnym `null`, nie negacją stanu.
    expect(kod).toContain('useEffect(');
    expect(kod).toContain('setOtwarteNaSciezce((poprzednia) =>');
    expect(kod).toMatch(/poprzednia === null \|\| poprzednia === sciezka \? poprzednia : null/);
    expect(kod).toMatch(/\},\s*\[sciezka\]\);/);
    expect(kod).not.toMatch(/setOtwarteNaSciezce\(\s*!/);
    expect(kod).not.toMatch(/setOtwarteNaSciezce\(\(poprzedni\w*\)\s*=>\s*!poprzedni/);
  });

  it('główne zakładki kapsuły jawnie zamykają arkusz (ref → `zamknijStan`)', () => {
    const zrodlo = arkusz();

    // Arkusz oddaje kapsule funkcję zamykającą; tapnięcie Pulpitu, Kadry,
    // Planu czy Danych domyka menu jawnie, zamiast liczyć tylko na to, że
    // zmiana ścieżki „przypadkiem” zgasi porównanie.
    expect(zrodlo).toContain('zamknijArkuszRef');
    expect(zrodlo).toContain('zamknijArkuszRef.current = zamknijStan;');
    expect(zrodlo).toContain('zamknijArkuszRef: RefObject<(() => void) | null>');

    for (const [platforma, zrodloKapsuly] of [
      ['android', kapsuly()[0]],
      ['ios', kapsuly()[1]],
    ] as const) {
      const kod = bezKomentarzy(zrodloKapsuly);
      expect(kod, `wariant ${platforma}`).toContain("import { useRef } from 'react'");
      expect(kod, `wariant ${platforma}`).toContain('useRef<(() => void) | null>(null)');
      expect(kod, `wariant ${platforma}`).toContain('zamknijArkuszRef.current?.();');
      expect(kod, `wariant ${platforma}`).toContain('zamknijArkuszRef={zamknijArkuszRef}');
      // Zamknięcie stoi PRZED optymistycznym wyborem zakładki.
      const zamkniecie = kod.indexOf('zamknijArkuszRef.current?.();');
      expect(zamkniecie, `wariant ${platforma}`).toBeGreaterThan(-1);
      expect(kod.indexOf('wybierz(item.href)', zamkniecie), `wariant ${platforma}`).toBeGreaterThan(
        zamkniecie,
      );
    }
  });

  it('arkusz nawiguje po stronie klienta i zamyka się sam po zmianie ścieżki', () => {
    const zrodlo = arkusz();

    // Bez `<Link>` klik pozycji byłby pełnym przeładowaniem dokumentu.
    expect(zrodlo).toContain("from 'next/link'");
    expect(zrodlo).toContain('href={pozycja.href}');
    expect(zrodlo).not.toMatch(/window\.location/);
    expect(zrodlo).not.toContain('prefetch={false}');

    // Otwartość jest związana ze ścieżką: po przejściu na `/sezon` arkusz
    // znika bez ręcznego `setState` w linku, a `useModalBack` nie cofa historii.
    expect(zrodlo).toContain('usePathname');
    expect(zrodlo).toContain('const otwarte = otwarteNaSciezce === sciezka;');
    expect(zrodlo).toContain('useModalBack({ otwarty: otwarte, onZamknij: zamknijStan })');

    // Pozycje pochodzą z `WIECEJ_POZYCJE` (przez filtr `pokazKlub`) —
    // bez duplikowania listy w JSX.
    expect(zrodlo).toContain('pozycje.map');
    expect(zrodlo).toContain('{pozycja.label}');

    // Wiersz nie może blokować nawigacji ani zamykać arkusza przed `click`,
    // bo wtedy tapnięcie w pozycję kończyłoby się niczym (`pendingHref`
    // ustawiamy dopiero w `onClick`, bez `preventDefault()`).
    const kod = bezKomentarzy(zrodlo);
    expect(kod).not.toContain('onPointerDown');
    expect(kod).not.toContain('preventDefault');
    expect(kod).not.toContain('disabled');
    expect(kod).toContain('if (aktywna) zamknijStan();');
  });
});
