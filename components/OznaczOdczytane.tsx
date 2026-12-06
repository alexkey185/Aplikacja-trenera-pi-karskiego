'use client';

import { useEffect } from 'react';
import { oznaczPanelOdczytany } from '@/lib/powiadomienia-akcje';

/**
 * Zeruje licznik „nowe decyzje” po wejściu w panel.
 *
 * Celowo z opóźnieniem: plakietka i wyróżnienia nowych pozycji muszą być
 * widoczne w tym renderze, w którym użytkownik przyszedł. Bez opóźnienia
 * akcja i tak nie zmieni już wyświetlonej strony, ale odświeżenie mogłoby
 * zabrać podświetlenie zanim ktokolwiek je zauważy.
 *
 * UWAGA: nie używamy tu `useRef` jako strażnika „raz na życie”. React 19
 * w StrictMode montuje efekt podwójnie (mount → cleanup → mount): strażnik
 * blokował drugi przebieg, a `clearTimeout` z cleanup kasował pierwszy timer —
 * akcja nie odpalała się NIGDY w trybie deweloperskim (i u każdego, kto
 * włączy StrictMode). Sam `clearTimeout` wystarcza: podwójny montaż kończy
 * się jednym działającym timerem.
 */
export function OznaczOdczytane({ obszar }: { obszar: 'rodzic' | 'trener' }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      void oznaczPanelOdczytany(obszar).catch(() => {});
    }, 1500);

    return () => clearTimeout(timer);
  }, [obszar]);

  return null;
}
