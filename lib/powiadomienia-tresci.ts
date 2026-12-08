// ═══════════════════════════════════════════════════════════════
// Treści powiadomień (push + e-mail + panel).
//
// Plik jest czysto funkcyjny i NIE importuje niczego z serwera —
// dzięki temu te same napisy trafiają do powiadomień i do testów,
// a formatowanie da się sprawdzić bez bazy.
//
// Decyzje trenera zniknęły razem z akceptacją zgłoszeń — trener dostaje
// wyłącznie push o nowej nieobecności zadeklarowanej przez rodzica.
// ═══════════════════════════════════════════════════════════════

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

export type NowaNieobecnoscWejscie = {
  zawodnik: string;
  powod: string;
  dataOd: string;
  dataDo: string;
};

export function trescNowejNieobecnosci({
  zawodnik,
  powod,
  dataOd,
  dataDo,
}: NowaNieobecnoscWejscie): TrescPowiadomienia {
  return {
    title: `Zgłoszona nieobecność: ${zawodnik}`,
    body: `${opisZakresu(dataOd, dataDo)} · ${powod}. Szczegóły w pulpicie.`,
  };
}

/**
 * Tag powiadomienia systemowego: komunikat z tym samym tagiem **zastępuje**
 * poprzedni (tak działa `showNotification`). Jeden wspólny tag sprawiał, że
 * przy dwóch zgłoszeniach trener widział wyłącznie ostatnie — dlatego tag
 * zawiera zawodnika i dzień: zgłoszenia dwójki dzieci nie zjadają się
 * nawzajem, a korekta zgłoszenia tego samego dziecka zastępuje poprzedni alert.
 */
export function tagNieobecnosci(zawodnikId: number | string, dataOd: string): string {
  return `nieobecnosc-${zawodnikId}-${dataOd}`;
}
