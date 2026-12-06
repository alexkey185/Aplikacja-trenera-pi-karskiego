// ═══════════════════════════════════════════════════════════════
// Treści powiadomień (push + e-mail + panel).
//
// Plik jest czysto funkcyjny i NIE importuje niczego z serwera —
// dzięki temu te same napisy trafiają do powiadomień i do testów,
// a formatowanie da się sprawdzić bez bazy.
// ═══════════════════════════════════════════════════════════════

import type { StatusNieobecnosci } from '@/lib/nieobecnosci';

export type TrescPowiadomienia = { title: string; body: string };

/** `2026-12-12` → `12.12.2026` (bez parsowania daty, żeby nie łapać stref). */
export function formatDzien(iso: string): string {
  const [rok, miesiac, dzien] = iso.split('-');
  if (!rok || !miesiac || !dzien) return iso;
  return `${dzien}.${miesiac}.${rok}`;
}

/** Jednodniowe → `12.12.2026`, zakres → `12.12.2026 – 15.12.2026`. */
export function opisZakresu(od: string, doDnia?: string): string {
  const poczatek = formatDzien(od);
  if (!doDnia || doDnia === od) return poczatek;
  return `${poczatek} – ${formatDzien(doDnia)}`;
}

const CZASOWNIK: Record<'zaakceptowane' | 'odrzucone', string> = {
  zaakceptowane: 'Zaakceptowano nieobecność',
  odrzucone: 'Odrzucono zgłoszenie nieobecności',
};

export type DecyzjaWejscie = {
  zawodnik: string;
  status: Extract<StatusNieobecnosci, 'zaakceptowane' | 'odrzucone'>;
  dataOd: string;
  dataDo: string;
};

export function trescDecyzji({ zawodnik, status, dataOd, dataDo }: DecyzjaWejscie): TrescPowiadomienia {
  return {
    title: `${CZASOWNIK[status]}: ${zawodnik}`,
    body: `${opisZakresu(dataOd, dataDo)}. Szczegóły w panelu rodzica.`,
  };
}

export function tematEmailDecyzji({ zawodnik, status, dataOd, dataDo }: DecyzjaWejscie): string {
  const forma = status === 'zaakceptowane' ? 'zaakceptowana' : 'odrzucona';
  return `Nieobecność ${forma} — ${zawodnik}, ${opisZakresu(dataOd, dataDo)}`;
}

export function tekstEmailDecyzji(
  { zawodnik, status, dataOd, dataDo }: DecyzjaWejscie,
  powod: string,
): string {
  const zdanie =
    status === 'zaakceptowane'
      ? 'Trener zaakceptował zgłoszenie. Zawodnik ma wpisaną obecność „usprawiedliwiony”.'
      : 'Trener odrzucił zgłoszenie. Jeśli to pomyłka, skontaktuj się z trenerem.';
  return [
    `${zdanie}`,
    '',
    `Zawodnik: ${zawodnik}`,
    `Termin: ${opisZakresu(dataOd, dataDo)}`,
    `Powód: ${powod}`,
    '',
    'Talent — aplikacja trenera',
  ].join('\n');
}

export type NoweZgloszenieWejscie = {
  zawodnik: string;
  powod: string;
  dataOd: string;
  dataDo: string;
};

export function trescNowegoZgloszenia({
  zawodnik,
  powod,
  dataOd,
  dataDo,
}: NoweZgloszenieWejscie): TrescPowiadomienia {
  return {
    title: `Nowe zgłoszenie nieobecności: ${zawodnik}`,
    body: `${opisZakresu(dataOd, dataDo)} · ${powod}. Zdecyduj w pulpicie.`,
  };
}
