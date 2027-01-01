/**
 * Gotowa wiadomość do wklejenia na WhatsAppa / SMS — „Kopiuj na WhatsApp”.
 *
 * Trener stoi na boisku i chce jednym wklejeniem dotrzeć do rodziców, którzy
 * nie mają włączonego pusha (albo nie zdążyli go włączyć). Treść liczy czysta
 * funkcja, więc jest testowalna i taka sama w panelu trenera i w podpowiedziach.
 *
 * Zasady: data + godzina + typ po polsku, przy odwołaniu wyraźne „ODWOŁANE”
 * z powodem, przy zmianie planu/informacji treść dopisku, na końcu link do
 * panelu rodzica (rodzic klika i widzi deklaracje oraz kalendarz).
 */

import { formatDisplay } from './dates';
import { formatTypWydarzenia } from './dashboard-prezentacja';

/** Bezwzględny adres panelu rodzica — w SMS/WhatsApp musi być pełny URL. */
export const LINK_RODZICA_ABSOLUTNY = 'https://www.talentapp.pl/rodzic';

export type DaneKomunikatu = {
  /** Surowy `treningi.typ` (np. `trening_motoryczny`) — tłumaczy `formatTypWydarzenia`. */
  typ: string;
  /** `YYYY-MM-DD`. */
  data: string;
  /** `HH:MM` albo `HH:MM:SS`; `null` = wydarzenie bez godziny. */
  godzina?: string | null;
  odwolany?: boolean;
  powodOdwolania?: string | null;
  /** `treningi.notatki` — informacja dla rodziców („Zbiórka 17:30”, „Zajęcia na hali”). */
  notatki?: string | null;
};

/** `17:30:00` → `17:30` (baza trzyma sekundy, rodzic ich nie potrzebuje). */
function godzinaKrotka(godzina?: string | null): string | null {
  const g = godzina?.trim();
  return g ? g.slice(0, 5) : null;
}

/**
 * Jedna zwięzła wiadomość: „Trening 12.12.2026, 17:00 — zajęcia ODWOŁANE.
 * Powód: Pogoda — zajęcia odwołane. Szczegóły: https://www.talentapp.pl/rodzic”.
 */
export function komunikatWydarzenia(dane: DaneKomunikatu): string {
  const godzina = godzinaKrotka(dane.godzina);
  const kiedy = `${formatTypWydarzenia(dane.typ)} ${formatDisplay(dane.data)}${
    godzina ? `, ${godzina}` : ''
  }`;

  if (dane.odwolany) {
    const powod = dane.powodOdwolania?.trim();
    return `${kiedy} — zajęcia ODWOŁANE.${powod ? ` Powód: ${powod}.` : ''} Szczegóły: ${LINK_RODZICA_ABSOLUTNY}`;
  }

  // Notatka trenera często kończy się kropką — nie dokładamy drugiej.
  const notatka = dane.notatki?.trim().replace(/\.+$/, '');
  return `${kiedy}${notatka ? ` — ${notatka}` : ''}. Szczegóły: ${LINK_RODZICA_ABSOLUTNY}`;
}
