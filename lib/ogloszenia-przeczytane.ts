'use client';

import { useSyncExternalStore } from 'react';

import {
  KLUCZ_PRZECZYTANYCH_OGLOSZEN,
  oznaczPrzeczytane,
  wczytajPrzeczytane,
} from '@/lib/ogloszenia';

/**
 * Magazyn „przeczytanych ogłoszeń” po stronie przeglądarki rodzica.
 *
 * Baza nie ma tabeli odczytów ogłoszeń (i nie dokładamy jej bez uzgodnionej
 * migracji), więc znacznik „nowe” jest lokalny: znika po otwarciu szuflady
 * ogłoszeń i zostaje zapamiętany w `localStorage` na tym urządzeniu.
 *
 * `useSyncExternalStore` zamiast `useEffect + setState` — ten sam wzorzec co
 * w `lib/pwa-instalacja.ts` i `lib/use-mounted.ts`: bez setState w efekcie,
 * bez migotania na serwerze (migawka serwerowa to zawsze pusty obiekt).
 */
let stan: Record<string, string> = {};
let wczytano = false;
const subskrybenci = new Set<() => void>();

/** Stała migawka dla SSR — pusty obiekt nigdy się nie zmienia (brak pętli renderów). */
const PUSTY: Record<string, string> = {};

function subskrybuj(zwrot: () => void): () => void {
  subskrybenci.add(zwrot);
  if (!wczytano && typeof window !== 'undefined') {
    wczytano = true;
    try {
      stan = wczytajPrzeczytane(window.localStorage.getItem(KLUCZ_PRZECZYTANYCH_OGLOSZEN));
    } catch {
      // Prywatny tryb Safari / zablokowany storage — działamy bez pamięci.
      stan = {};
    }
  }
  return () => {
    subskrybenci.delete(zwrot);
  };
}

function migawka(): Record<string, string> {
  return stan;
}

function migawkaSerwera(): Record<string, string> {
  return PUSTY;
}

export function usePrzeczytaneOgloszenia(): Record<string, string> {
  return useSyncExternalStore(subskrybuj, migawka, migawkaSerwera);
}

/** Zapisuje przeczytanie ogłoszenia (jednorazowo) i powiadamia wszystkie karty. */
export function oznaczOgloszeniePrzeczytane(id: string): void {
  // Już przeczytane — nie ruszamy `localStorage` ani nie budzimy subskrybentów.
  if (stan[id]) return;
  stan = oznaczPrzeczytane(stan, id, new Date().toISOString());
  try {
    window.localStorage.setItem(KLUCZ_PRZECZYTANYCH_OGLOSZEN, JSON.stringify(stan));
  } catch {
    // Brak dostępu do storage nie może wywalić interakcji.
  }
  for (const zwrot of subskrybenci) zwrot();
}
