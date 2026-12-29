'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  NAZWA_CIASTECZKA_PANELU,
  wartoscCiasteczkaPanelu,
} from '@/lib/start-cel';

/**
 * Zapisuje nieczułą wskazówkę ostatniego panelu w ciasteczku
 * `talent_last_panel` — czyta ją wyłącznie inline skrypt `/start`, żeby rodzic
 * z instalowanej aplikacji trafiał od razu na `/rodzic`, a nie przez
 * `307 /dashboard → /rodzic`.
 *
 * To podpowiedź przekierowania, nie autoryzacja: ciasteczko jest bez
 * `HttpOnly` (musi je widzieć przeglądarka), `SameSite=Lax`, `Path=/`.
 * Uprawnienia egzekwuje serwer i RLS — przy wygasłej sesji `/rodzic` i tak
 * odbije na logowanie. Czyszczone przy wylogowaniu (`lib/auth-akcje.ts`).
 *
 * Zero renderu: komponent wisi w layoucie obu paneli i tylko aktualizuje
 * ciasteczko, gdy ścieżka wskaże inny panel niż zapisany.
 */
export function ZapiszOstatniPanel() {
  const sciezka = usePathname();

  useEffect(() => {
    const wartosc = wartoscCiasteczkaPanelu(sciezka);
    const juzJest = document.cookie
      .split(';')
      .map((czesc) => czesc.trim())
      .some((czesc) => czesc === `${NAZWA_CIASTECZKA_PANELU}=${wartosc}`);
    if (juzJest) return;

    document.cookie = `${NAZWA_CIASTECZKA_PANELU}=${wartosc}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [sciezka]);

  return null;
}
