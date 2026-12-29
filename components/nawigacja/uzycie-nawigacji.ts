'use client';

import { usePathname } from 'next/navigation';
import { czyPozycjaAktywna } from '@/lib/nawigacja';
import { useOptymistycznyWybor } from './uzycie-wyboru';

/**
 * Stan aktywnej pozycji nawigacji wspólny dla sidebara i obu wariantów
 * mobilnych (Android / iOS).
 *
 * Podświetlenie liczy `lib/nawigacja` (aliasy sekcji: karta zawodnika
 * i formularze `/zawodnicy/...` to nadal Kadra). Wcześniej porównanie
 * `startsWith` gasiło cały pasek na karcie zawodnika.
 *
 * Optymistyczne podświetlenie: pigułka zapala się już na `pointerdown`, a nie
 * po tym, jak serwer odda nowy ekran. Na telefonie pierwsze tapnięcie po
 * otwarciu PWA trafia w chwilę, gdy główny wątek jest zajęty hydratacją
 * i dociąganiem chunka trasy — trener widział wtedy „nic się nie dzieje”
 * i tapiał kilka razy. Teraz dotyk dostaje natychmiastową odpowiedź.
 *
 * Stan i bezpiecznik 4 s żyją w `useOptymistycznyWybor`; tu dokładamy tylko
 * regułę „która pozycja jest aktywna” z `lib/nawigacja`.
 */
export function useNawigacja() {
  const pathname = usePathname();
  const isActive = (href: string) => czyPozycjaAktywna(pathname, href);
  const { optymistyczna, ustawPending } = useOptymistycznyWybor(pathname);

  const aktywnaPozycja = (href: string) =>
    optymistyczna ? optymistyczna === href : isActive(href);

  return { aktywnaPozycja, wybierz: ustawPending };
}
