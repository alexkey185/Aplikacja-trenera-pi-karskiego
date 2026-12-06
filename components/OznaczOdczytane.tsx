'use client';

import { useEffect, useRef } from 'react';
import { oznaczPanelOdczytany } from '@/lib/powiadomienia-akcje';

/**
 * Zeruje licznik „nowe decyzje” po wejściu w panel.
 *
 * Celowo z opóźnieniem: plakietka i wyróżnienia nowych pozycji muszą być
 * widoczne w tym renderze, w którym użytkownik przyszedł. Bez opóźnienia
 * akcja i tak nie zmieni już wyświetlonej strony, ale odświeżenie mogłoby
 * zabrać podświetlenie zanim ktokolwiek je zauważy.
 */
export function OznaczOdczytane({ obszar }: { obszar: 'rodzic' | 'trener' }) {
  const wykonane = useRef(false);

  useEffect(() => {
    if (wykonane.current) return;
    wykonane.current = true;

    const timer = setTimeout(() => {
      void oznaczPanelOdczytany(obszar).catch(() => {});
    }, 1500);

    return () => clearTimeout(timer);
  }, [obszar]);

  return null;
}
