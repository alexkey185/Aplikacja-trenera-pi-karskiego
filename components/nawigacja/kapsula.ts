'use client';

import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';

/**
 * Ramka szklanej kapsuły (`p-1.5` = 6 px wokół siatki zakładek) nie może być
 * martwą strefą. Dotknięcie w tę ramkę jest przypisywane do NAJBLIŻSZEJ
 * zakładki: `pointerdown` zapala od razu jej optymistyczną pigułkę, a `click`
 * klika prawdziwy link/przycisk (albo „Więcej”), więc nawigacja działa za
 * pierwszym dotknięciem — także wtedy, gdy palec trafił o 2 px obok kafelka.
 *
 * Nie ruszamy `p-1.5` z kapsuły (testy i geometria 62 px), nie dokładamy
 * przezroczystych nakładek na wierzchu treści — jedyne, co robimy, to
 * przekierowanie zdarzenia, które i tak trafiło w samą kapsułę.
 *
 * WAŻNE: handler wisi na `<nav>`, a arkusz „Więcej” jest wprawdzie w portalu do
 * `document.body`, ale w drzewie REACTA nadal jest dzieckiem tej kapsuły.
 * Zdarzenia z portalu bąbelkują więc po drzewie komponentów i docierają do
 * `onPointerDown`/`onClick` kapsuły, choć w DOM nie są jej dziećmi. Bez bramki
 * `zdarzenieZKapsuly()` tapnięcie „Sezon” w arkuszu było dodatkowo
 * przekierowywane na najbliższą zakładkę kapsuły i kończyło się nawigacją na
 * złą trasę (albo — gdy najbliższą była bieżąca zakładka — „brakiem reakcji”
 * i otwartym arkuszem).
 */

/** Atrybut na zakładkach kapsuły (linki i przycisk „Więcej”). */
export const ATRYBUT_ZAKLADKI = 'data-zakladka-kapsuly';

/** Selektor wszystkich klikalnych zakładek kapsuły. */
const SELEKTOR_ZAKLADEK = `a[${ATRYBUT_ZAKLADKI}],button[${ATRYBUT_ZAKLADKI}]`;

/** Najbliższa zakładka kapsuły dla pozycji poziomej `x` (środek kafla). */
export function najblizszaZakladka(pojemnik: HTMLElement, x: number): HTMLElement | null {
  const zakladki = Array.from(pojemnik.querySelectorAll<HTMLElement>(SELEKTOR_ZAKLADEK));
  let najlepsza: HTMLElement | null = null;
  let najlepszyDystans = Number.POSITIVE_INFINITY;

  for (const zakladka of zakladki) {
    const ramka = zakladka.getBoundingClientRect();
    const dystans = Math.abs(x - (ramka.left + ramka.width / 2));
    if (dystans < najlepszyDystans) {
      najlepszyDystans = dystans;
      najlepsza = zakladka;
    }
  }

  return najlepsza;
}

/** Czy zdarzenie trafiło bezpośrednio w zakładkę (a nie w ramkę kapsuły). */
function trafionoWZakladke(zdarzenie: ReactMouseEvent<HTMLElement> | ReactPointerEvent<HTMLElement>) {
  const cel = zdarzenie.target as HTMLElement | null;
  return Boolean(cel?.closest(SELEKTOR_ZAKLADEK));
}

/**
 * Czy zdarzenie pochodzi z wnętrza kapsuły w DOM.
 *
 * Zdarzenia z portalu (`PozycjaWiecej` → `document.body`) bąbelkują po drzewie
 * Reacta przez `<nav>`, ale `target` nie jest dzieckiem kapsuły. Ta bramka
 * odcina je, zanim `trafienieWRamkeKapsuly` / `ramkaKapsulyPointerDown` zdążą
 * przepiąć tapnięcie na najbliższą zakładkę.
 */
function zdarzenieZKapsuly(
  pojemnik: HTMLElement,
  zdarzenie: { target: EventTarget | null },
): boolean {
  const cel = zdarzenie.target;
  return cel instanceof Node && pojemnik.contains(cel);
}

/**
 * `onClick` kapsuły: tap w ramkę klika najbliższą zakładkę (prawdziwy link
 * Nexta, więc nawigacja jest kliencka i prefetchowana).
 */
export function trafienieWRamkeKapsuly(zdarzenie: ReactMouseEvent<HTMLElement>): void {
  if (!zdarzenieZKapsuly(zdarzenie.currentTarget, zdarzenie)) return;
  if (trafionoWZakladke(zdarzenie)) return;
  najblizszaZakladka(zdarzenie.currentTarget, zdarzenie.clientX)?.click();
}

/**
 * `onPointerDown` kapsuły: tap w ramkę zapala pigułkę najbliższej zakładki
 * jeszcze przed `click` (ta sama natychmiastowa reakcja co na samym kaflu).
 */
export function ramkaKapsulyPointerDown(
  zdarzenie: ReactPointerEvent<HTMLElement>,
  wybierz: (href: string) => void,
): void {
  if (!zdarzenieZKapsuly(zdarzenie.currentTarget, zdarzenie)) return;
  if (trafionoWZakladke(zdarzenie)) return;
  const href = najblizszaZakladka(zdarzenie.currentTarget, zdarzenie.clientX)?.getAttribute('data-href');
  if (href) wybierz(href);
}
