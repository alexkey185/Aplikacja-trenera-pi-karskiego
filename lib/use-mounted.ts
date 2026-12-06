'use client';

import { useSyncExternalStore } from 'react';

/** Pusta subskrypcja — stan „jesteśmy na kliencie" nigdy się nie zmienia. */
const subskrybuj = () => () => {};

/**
 * `true` po hydratacji (na serwerze zawsze `false`).
 *
 * Używamy `useSyncExternalStore` zamiast `useEffect(() => setMounted(true))`,
 * bo to ten sam efekt bez zbędnego re-rendera i bez łamania reguły
 * `react-hooks/set-state-in-effect` (setState synchroniczny w efekcie).
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subskrybuj,
    () => true, // klient
    () => false, // serwer / pierwszy render hydratacji
  );
}
