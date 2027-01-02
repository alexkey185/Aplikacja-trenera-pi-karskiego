'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Prefetch trasy dopiero po SYGNALE INTENCJI (najazd kursorem, dotyk, fokus) —
 * nigdy automatycznie po wejściu w viewport.
 *
 * Pomiar produkcji (`GET /dashboard`): `<Link prefetch={true}>` w pasku bocznym
 * i kapsule odpalał w pierwszej sekundzie po starcie salwę ~16 wywołań funkcji
 * (po 2–3 na trasę: `/kadra`, `/kalendarz`, `/statystyki`…), które wybudzały
 * zimne funkcje serverless i zapychały łącze, zanim trener cokolwiek kliknął.
 * Przy `cacheComponents: false` `prefetch={true}` to PEŁNY render trasy po
 * stronie serwera (z jej zapytaniami do bazy), więc każdy taki link to
 * pełny koszt strony, do której użytkownik może wcale nie iść.
 *
 * Rozwiązanie: linki nawigacji mają `prefetch={false}` (zero automatycznych
 * pobrań), a ten hook woła `router.prefetch(href)` dopiero gdy palec/kursor
 * jest już nad pozycją — czyli ~100–300 ms przed kliknięciem, co wystarcza,
 * żeby pierwsze przejście było szybkie, a wejście na Pulpit ciche.
 */
export function usePrefetchTrasy() {
  const router = useRouter();
  return useCallback(
    (href: string) => {
      router.prefetch(href);
    },
    [router],
  );
}
