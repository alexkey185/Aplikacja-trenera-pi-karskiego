'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Odświeża dane serwerowe, gdy użytkownik wraca do karty / aplikacji.
 *
 * Plakietka „nowe decyzje” jest liczona na serwerze (SSR), więc bez tego
 * komponentu rodzic, który zostawił aplikację w tle, a trener w międzyczasie
 * rozpatrzył zgłoszenie, zobaczy nieaktualny licznik do najbliższego
 * przeładowania strony. Telefon rzadko kiedy sam przeładuje PWA — dlatego
 * odświeżamy przy `visibilitychange` i `focus`.
 *
 * Minimalny odstęp chroni przed serią żądań: przełączanie aplikacji
 * telefon→przeglądarka→aplikacja potrafi wywołać oba zdarzenia pod rząd.
 */
export function OdswiezPrzyPowrocie({ minSekund = 60 }: { minSekund?: number }) {
  const router = useRouter();

  useEffect(() => {
    let ostatnie = Date.now();

    const odswiez = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - ostatnie < minSekund * 1000) return;
      ostatnie = Date.now();
      router.refresh();
    };

    document.addEventListener('visibilitychange', odswiez);
    window.addEventListener('focus', odswiez);

    return () => {
      document.removeEventListener('visibilitychange', odswiez);
      window.removeEventListener('focus', odswiez);
    };
  }, [minSekund, router]);

  return null;
}
