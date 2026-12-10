/**
 * Retencja zaproszeń do drużyny — czysta logika, bez bazy.
 *
 * `druzyna_zaproszenia` trzyma dane kontaktowe rodzica (adres e-mail albo numer
 * telefonu), hash tokenu i daty. Bez sprzątania wiersze zostają na zawsze, a
 * Polityka prywatności (pkt 5) obiecuje konkretny okres — dlatego granice
 * wyliczamy tutaj, a usuwa je cron (`/api/cron/czyszczenie-zaproszen`).
 *
 * Dwa różne okresy, bo to dwie różne sytuacje:
 *
 *   - zaproszenie **nieużywane** (wygasło, zostało cofnięte, nikt go nie
 *     przyjął) — nie ma czego dowodzić, dane kontaktowe są zbędne najszybciej;
 *   - zaproszenie **przyjęte** — jest dowodem, że opiekun dołączył do drużyny
 *     i zaakceptował dokumenty w danym dniu, więc trzymamy je dłużej, ale nie
 *     bez końca: relacja opiekun–zawodnik zostaje w `zawodnik_opiekunowie`,
 *     a akceptacja dokumentów w `user_consents`.
 *
 * Wartości muszą się zgadzać z tym, co deklaruje `/prywatnosc` pkt 5.
 */

/** Ile dni po wygaśnięciu trzymamy zaproszenie, którego nikt nie przyjął. */
export const DNI_NA_NIEUZYWANE_ZAPROSZENIA = 30;

/** Ile miesięcy trzymamy zaproszenie przyjęte (dowód dołączenia do drużyny). */
export const MIESIACE_NA_AKCEPTOWANE_ZAPROSZENIA = 12;

/**
 * Granica dla zaproszeń nieużywanych: wiersze z `expires_at` starszym niż ta
 * data są do usunięcia. Liczymy od wygaśnięcia, nie od wystawienia — samo
 * wystawienie nic nie znaczy, dopóki link jest ważny.
 */
export function granicaNieaktywnych(now: Date = new Date()): string {
  const granica = new Date(now.getTime() - DNI_NA_NIEUZYWANE_ZAPROSZENIA * 24 * 60 * 60 * 1000);
  return granica.toISOString();
}

/**
 * Granica dla zaproszeń przyjętych: wiersze z `accepted_at` starszym niż ta
 * data są do usunięcia. Miesiące liczymy kalendarzowo (`setMonth`), nie przez
 * stałą liczbę dni — inaczej granica przesuwałaby się o kilka dni zależnie od
 * tego, kiedy cron wystartował.
 */
export function granicaAkceptowanych(now: Date = new Date()): string {
  const granica = new Date(now.getTime());
  granica.setMonth(granica.getMonth() - MIESIACE_NA_AKCEPTOWANE_ZAPROSZENIA);
  return granica.toISOString();
}
