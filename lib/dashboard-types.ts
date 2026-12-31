/**
 * Typy współdzielone przez serwerowy `app/(app)/dashboard/page.tsx`
 * i dwa klienckie widoki pulpitu (desktop + mobile).
 *
 * Wcześniej każdy z tych plików definiował własną, identyczną kopię —
 * rozjazd między nimi kończył się błędem typów dopiero przy `tsc`.
 */

export type TreningZObecnoscia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  notatki: string | null;
  cykl_id: string | null;
  is_home?: boolean | null;
  wynik_gospodarzy?: number | null;
  wynik_gosci?: number | null;
  /** Trener odwołał zajęcia — wiersz zostaje, ale z plakietką ODWOŁANE. */
  odwolany?: boolean | null;
  /** Powód odwołania podany przez trenera (opcjonalny). */
  powod_odwolania?: string | null;
  obecnosc: { trening_id: number; status: string }[] | null;
  druzyna_kolor?: string | null;
  druzyna_nazwa?: string | null;
  /**
   * Rocznik drużyny (`druzyny.rocznik`). RPC go nie zwraca, więc doklejamy go
   * w `page.tsx` — w widoku mobilnym to on identyfikuje drużynę, bo sam kolor
   * nie mówi, czyje to zajęcia.
   */
  druzyna_rocznik?: number | null;
};

/**
 * Minimum danych o drużynie, jakie potrzebuje pulpit: powitanie i karta
 * statystyk podpisują się nazwą drużyny w jej kolorze.
 */
export type DruzynaPulpitu = {
  nazwa: string;
  kolor: string;
  /** Herb drużyny — nagłówek mobilny pokazuje go obok powitania. */
  logoUrl?: string | null;
};

export type AttendanceToCheck = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  druzyna_nazwa?: string | null;
};

/** Wiersz zwracany przez RPC `get_treningi_z_frekwencja`. */
export type MonthlyAttendanceEvent = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  druzyna_nazwa: string | null;
  obecni: number | null;
  nieobecni: number | null;
  /** Odwołane zajęcia nie wchodzą do frekwencji ani „do sprawdzenia”. */
  odwolany?: boolean | null;
};
