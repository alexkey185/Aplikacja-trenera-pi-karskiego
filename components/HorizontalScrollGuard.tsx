'use client';

import { useEffect } from 'react';

/**
 * Siatka bezpieczeństwa dla poziomego „pływania” strony na iOS.
 *
 * Właściwą przyczynę zamyka CSS (`overflow-x: clip` w `app/globals.css` —
 * `hidden` robiło z `<body>` drugi kontener przewijania i WebKit zostawiał
 * w nim przesunięcie po geście „odbicia”). Ten komponent jest dla telefonów
 * i stanów, w których CSS sam nie wystarcza:
 *  • iOS 15 nie zna `overflow: clip`, więc dostaje `hidden` i dalej może
 *    przesunąć stronę,
 *  • pojedynczy element szerszy od ekranu (np. nowa, szeroka siatka) potrafi
 *    przesunąć cały dokument także bez kontenera przewijania.
 *
 * Zamiast walki z konkretnym elementem zerujemy samo przesunięcie: gdy tylko
 * pojawi się niezerowe `window.scrollX` albo `scrollLeft` dokumentu/body,
 * wracamy na lewą krawędź. Użytkownik nie widzi wtedy uciętego nagłówka
 * ani karty przesuniętej poza ekran. Pionowe przewijanie zostaje nietknięte
 * (`scrollTo` zachowuje `scrollY`), a wewnętrzne poziome listy (np. filtry
 * kadry) mają własny kontener, więc ich nie ruszamy.
 */
export function HorizontalScrollGuard() {
  useEffect(() => {
    const wyzeruj = () => {
      if (window.scrollX !== 0) window.scrollTo(0, window.scrollY);

      const html = document.documentElement;
      if (html.scrollLeft !== 0) html.scrollLeft = 0;
      if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
    };

    // Od razu po hydratacji — widok mógł zostać przesunięty jeszcze przed
    // podpięciem Reacta (np. po powrocie z tła).
    wyzeruj();

    window.addEventListener('scroll', wyzeruj, { passive: true });
    window.addEventListener('resize', wyzeruj);
    window.addEventListener('pageshow', wyzeruj);
    document.addEventListener('visibilitychange', wyzeruj);

    return () => {
      window.removeEventListener('scroll', wyzeruj);
      window.removeEventListener('resize', wyzeruj);
      window.removeEventListener('pageshow', wyzeruj);
      document.removeEventListener('visibilitychange', wyzeruj);
    };
  }, []);

  return null;
}
