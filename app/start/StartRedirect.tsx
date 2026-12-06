'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Przejście z /start do właściwego pulitu.
 *
 * `router.replace` (a nie `push`) — żeby po powrocie z tła / cofnięciu nie
 * wracać na ekran startowy. Nawigacja jest client-side, więc statyczny shell
 * zostaje na ekranie do momentu, aż RSC /dashboard będzie gotowy — zamiast
 * ponownego pełnego ładowania dokumentu.
 */
export function StartRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard');
    // Awaryjnie (dopiero po 10 s): gdyby nawigacja RSC nie doszła wcale
    // (np. urwane łącze), robimy pełne przejście na /dashboard —
    // użytkownik nigdy nie zostaje na ekranie startowym.
    // Próg jest wysoki celowo: przy zimnej funkcji serwera nawigacja może
    // trwać kilka sekund i nie chcemy jej przerywać pustym przeładowaniem.
    const fallback = setTimeout(() => {
      window.location.replace('/dashboard');
    }, 10000);
    return () => clearTimeout(fallback);
  }, [router]);

  return null;
}
