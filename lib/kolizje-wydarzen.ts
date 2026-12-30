/**
 * Strażnik kolizji w kalendarzu.
 *
 * Ustalenie z trenerem: jedna drużyna nie może mieć dwóch wydarzeń o tej samej
 * godzinie tego samego dnia — ani dwóch treningów, ani treningu i meczu.
 * Wcześniej dało się zapisać „Trening 18:00” obok „Mecz 18:00” dla tego samego
 * rocznika i panel dnia pokazywał dwie pozycje o 18:00, z których żadna nie była
 * „tą właściwą”.
 *
 * Blokada siedzi w akcjach zapisu (nowe wydarzenie i edycja), a nie w indeksie
 * UNIQUE w bazie: w istniejących danych zdarzają się już takie duplikaty, więc
 * migracja z indeksem wywaliłaby się na produkcji. Funkcje tutaj są czyste —
 * dzięki temu mają testy i nie ciągną za sobą klienta Supabase.
 */

import { formatDisplay } from './dates';

/** Wydarzenie, które próbujemy zapisać (jedno albo cała seria). */
export type WydarzenieDoSprawdzenia = {
  /** Data w formacie `YYYY-MM-DD`. */
  data: string;
  /** Godzina w formacie `HH:MM` albo `HH:MM:SS`. */
  godzina: string;
};

/** Wydarzenie, które już jest w bazie i może kolidować. */
export type IstniejaceWydarzenie = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
};

/** Kolizja to po prostu wydarzenie, na które nowe nachodzi. */
export type KolizjaWydarzenia = IstniejaceWydarzenie;

/**
 * `18:00:00` z bazy i `18:00` z formularza to dla trenera ta sama godzina —
 * bez normalizacji kolumna `time` nigdy nie trafiałaby w wartość z inputa.
 */
export function godzinaBezSekund(godzina: string): string {
  const dopasowanie = /^(\d{1,2}):(\d{2})/.exec(godzina.trim());
  if (!dopasowanie) return godzina.trim();

  return `${dopasowanie[1].padStart(2, '0')}:${dopasowanie[2]}`;
}

/** Klucz „slot” — dzień i godzina bez sekund. */
export function kluczSlotu({ data, godzina }: WydarzenieDoSprawdzenia): string {
  return `${data}T${godzinaBezSekund(godzina)}`;
}

/**
 * Pierwsza kolizja z listy kandydatów (przy cyklu sprawdzamy wszystkie terminy
 * serii) albo `null`, gdy terminy są wolne.
 */
export function znajdzKolizje(
  kandydaci: readonly WydarzenieDoSprawdzenia[],
  istniejace: readonly IstniejaceWydarzenie[],
): KolizjaWydarzenia | null {
  if (kandydaci.length === 0 || istniejace.length === 0) return null;

  const zajeteSloty = new Map<string, IstniejaceWydarzenie>();
  for (const wydarzenie of istniejace) {
    // Pierwsze trafienie na slot zostaje: komunikat mówi, co w kalendarzu było
    // wcześniej („ma już zaplanowany…”), więc nie nadpisujemy go kolejnym
    // duplikatem z bazy.
    if (!zajeteSloty.has(kluczSlotu(wydarzenie))) {
      zajeteSloty.set(kluczSlotu(wydarzenie), wydarzenie);
    }
  }

  for (const kandydat of kandydaci) {
    const trafienie = zajeteSloty.get(kluczSlotu(kandydat));
    if (trafienie) return trafienie;
  }

  return null;
}

const NAZWY_TYPU: Record<string, string> = {
  trening: 'trening',
  trening_motoryczny: 'trening motoryczny',
  mecz: 'mecz',
  sparing: 'sparing',
  turniej: 'turniej',
};

/** „mecz vs. Zuch Orzepowice o 18:00 (09.12.2026)” */
export function opisKolizji(kolizja: KolizjaWydarzenia): string {
  const typ = NAZWY_TYPU[kolizja.typ] ?? kolizja.typ;
  const rywal = kolizja.przeciwnik ? ` vs. ${kolizja.przeciwnik}` : '';

  return `${typ}${rywal} o ${godzinaBezSekund(kolizja.godzina)} (${formatDisplay(kolizja.data)})`;
}

/**
 * Komunikat mówi, CO już stoi w kalendarzu i w którym dniu — samo „Nie można
 * zapisać” nie pomaga, bo trener nie wie, czy przesunąć godzinę, czy usunąć
 * tamto wydarzenie.
 */
export function komunikatKolizji(kolizja: KolizjaWydarzenia): string {
  return `O tej godzinie drużyna ma już zaplanowany ${opisKolizji(
    kolizja,
  )}. Zmień godzinę albo usuń tamto wydarzenie.`;
}
