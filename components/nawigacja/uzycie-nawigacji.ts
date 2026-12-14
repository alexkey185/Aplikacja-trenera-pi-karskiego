'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { czyPozycjaAktywna } from '@/lib/nawigacja';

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
 * Nie używamy `useEffect` do czyszczenia: stan pamięta ścieżkę, na której
 * padł wybór, więc po przejściu na nową trasę (`usePathname()`) porównanie
 * przestaje pasować i wraca podświetlenie z prawdziwej ścieżki — bez
 * dodatkowego renderu i bez ostrzeżeń react-hooks.
 */
export function useNawigacja() {
  const pathname = usePathname();
  const isActive = (href: string) => czyPozycjaAktywna(pathname, href);

  const [wybor, setWybor] = useState<{ href: string; sciezka: string | null } | null>(null);
  const optymistyczna = wybor && wybor.sciezka === pathname ? wybor.href : null;
  const aktywnaPozycja = (href: string) =>
    optymistyczna ? optymistyczna === href : isActive(href);
  const wybierz = (href: string) => setWybor({ href, sciezka: pathname });

  return { aktywnaPozycja, wybierz };
}
