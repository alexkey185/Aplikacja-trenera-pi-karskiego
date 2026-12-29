'use client';

import { useEffect, useState } from 'react';

/**
 * Optymistyczne podświetlenie zakładki (`pendingHref`) dla dolnej nawigacji.
 *
 * Problem: na telefonie pierwsze tapnięcie po otwarciu PWA trafia w chwilę, gdy
 * główny wątek zajmuje hydratacja i dociąganie chunka trasy. Bez lokalnego
 * stanu pigułka `.nav-glass-active` przeskakiwała dopiero po odpowiedzi serwera
 * — trener widział „nic się nie dzieje” i tapiał drugi raz („podwójne klikanie”).
 *
 * Rozwiązanie: `onPointerDown` ustawia `pendingHref` natychmiast (jedna klatka),
 * a pigułka przeskakuje na klikniętą zakładkę od razu. Stan pamięta ścieżkę, na
 * której padł wybór, więc po nawigacji (`usePathname()`) sam przestaje pasować —
 * bez `setState` w efekcie i bez dodatkowego renderu.
 *
 * Bezpiecznik: gdy nawigacja zostanie przerwana (błąd, `history.back()`, zrywana
 * sieć), po 4 s podświetlenie wraca do prawdziwej ścieżki. Timeout czyści się
 * razem z odmontowaniem komponentu i przy każdym nowym wyborze.
 */

/** Po ilu ms optymistyczne podświetlenie wygasa, gdy nawigacja się nie udała. */
export const CZAS_BEZPIECZNIKA_WYBORU_MS = 4000;

export type WyborZakladki = { href: string; sciezka: string | null };

export function useOptymistycznyWybor(sciezka: string | null) {
  const [pendingHref, setPendingHref] = useState<WyborZakladki | null>(null);

  // Pigułka „pamięta” ścieżkę wyboru: po przejściu na nową trasę porównanie
  // przestaje pasować, więc podświetlenie wraca do prawdziwej ścieżki.
  const optymistyczna = pendingHref && pendingHref.sciezka === sciezka ? pendingHref.href : null;

  useEffect(() => {
    if (!pendingHref) return;
    const bezpiecznik = setTimeout(() => setPendingHref(null), CZAS_BEZPIECZNIKA_WYBORU_MS);
    return () => clearTimeout(bezpiecznik);
  }, [pendingHref]);

  return {
    optymistyczna,
    /** Wołane w `onPointerDown` zakładki — reakcja natychmiast, przed nawigacją. */
    ustawPending: (href: string) => setPendingHref({ href, sciezka }),
  };
}
