/**
 * Wydarzenie w kalendarzu trenera.
 *
 * Kalendarz czyta je wprost z tabeli `treningi` (bez RPC z frekwencją) — ekran
 * nie potrzebuje liczników obecności, a to one były najdroższą częścią
 * zapytania. Wybieramy tylko pola, które faktycznie rysujemy, plus te, których
 * potrzebuje modal dnia (`cykl_id` decyduje o zakresie usuwania, wyniki pokazuje
 * kafelek meczu).
 */
export type WydarzenieKalendarza = {
  id: number;
  /** Data w formacie `YYYY-MM-DD`. */
  data: string;
  /** Godzina w formacie `HH:MM:SS` (pole `godzina` z bazy). */
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  /** Identyfikator cyklu — modal pyta nim „ten dzień czy cała seria?”. */
  cykl_id: string | null;
  is_home: boolean | null;
  wynik_gospodarzy: number | null;
  wynik_gosci: number | null;
  /** Trener odwołał zajęcia — wiersz zostaje, ale z plakietką ODWOŁANE. */
  odwolany: boolean;
  /** Powód odwołania podany przez trenera (opcjonalny). */
  powod_odwolania: string | null;
  druzyna_id: string;
  druzyna_nazwa: string | null;
  druzyna_kolor: string | null;
  druzyna_rocznik: number | null;
};

/** Mapa `data ISO -> wydarzenia dnia`, w której pracuje siatka kalendarza. */
export type MapaDni = Record<string, WydarzenieKalendarza[]>;

