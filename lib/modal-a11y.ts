'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Wspólna obsługa dostępności modala — jedno miejsce dla obu ekranów.
 *
 * `aria-modal="true"` sam **nie** przenosi ani nie więzi fokusu. Bez tego kodu
 * Tab wychodził na elementy pod modalem (rodzic przewijał w myślach listę,
 * której nie widzi), Escape nie zamykał okna, a po zamknięciu fokus spadał na
 * `<body>` i osoba z klawiaturą zaczynała nawigację od początku strony.
 *
 * Logika jest wydzielona, bo modala rysują dwa ekrany: kalendarz trenera
 * (`components/ModalDnia.tsx` — wydarzenia z akcjami) i kalendarz rodzica
 * (`components/SiatkaRodzica.tsx` — sam podgląd dnia). Wcześniej każde
 * okno miało własną kopię pułapki fokusu i wystarczyło poprawić jedną,
 * żeby druga zaczęła wypuszczać fokus poza panel.
 *
 * Nazwa z przedrostkiem `use` jest wymogiem `react-hooks/rules-of-hooks` —
 * komentarze i reszta kodu zostają po polsku, jak w całym repo.
 */
const SELEKTOR_FOKUSOWALNYCH = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function useModalA11y({
  panelRef,
  fokusStartowyRef,
  onZamknij,
  aktywny = true,
}: {
  /** Panel dialogu — w nim szukamy elementów fokusowalnych. */
  panelRef: RefObject<HTMLElement | null>;
  /** Element, który dostaje fokus po otwarciu (zwykle przycisk „Zamknij”). */
  fokusStartowyRef: RefObject<HTMLElement | null>;
  /** Zamknięcie modala — wołane przez Escape i przez klik w tło. */
  onZamknij: () => void;
  /**
   * `false` dla komponentów, które istnieją w DOM także po zamknięciu okna
   * (FAB-y). Dzięki temu hook nie blokuje przewijania ani nie przenosi fokusu,
   * dopóki panel nie jest naprawdę otwarty.
   */
  aktywny?: boolean;
}) {
  // Escape zamyka modal — tak samo jak klik w tło. Bez tego trener i rodzic na
  // telefonie musieli trafić w krzyżyk, a na klawiaturze nie było żadnej drogi
  // wyjścia.
  useEffect(() => {
    if (!aktywny) return;

    const naKlawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === 'Escape') {
        onZamknij();
        return;
      }

      if (zdarzenie.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;

      const fokusowalne = panel.querySelectorAll<HTMLElement>(SELEKTOR_FOKUSOWALNYCH);
      const pierwszy = fokusowalne[0];
      const ostatni = fokusowalne[fokusowalne.length - 1];
      if (!pierwszy || !ostatni) return;

      if (zdarzenie.shiftKey && document.activeElement === pierwszy) {
        zdarzenie.preventDefault();
        ostatni.focus();
      } else if (!zdarzenie.shiftKey && document.activeElement === ostatni) {
        zdarzenie.preventDefault();
        pierwszy.focus();
      }
    };

    document.addEventListener('keydown', naKlawisz);
    return () => document.removeEventListener('keydown', naKlawisz);
  }, [aktywny, onZamknij, panelRef]);

  // Otwarcie: fokus na pierwszy sensowny element dialogu, blokada przewijania
  // tła i zapamiętanie miejsca powrotu.
  useEffect(() => {
    if (!aktywny) return;

    const poprzedniFocus = document.activeElement as HTMLElement | null;
    const poprzedniOverflow = document.body.style.overflow;

    fokusStartowyRef.current?.focus();
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = poprzedniOverflow;
      // Element mógł zniknąć z DOM (np. zmiana dnia w siatce) — wtedy
      // `isConnected` chroni przed wywołaniem focus na odłączonym węźle.
      if (poprzedniFocus?.isConnected) poprzedniFocus.focus();
    };
  }, [aktywny, fokusStartowyRef]);
}
