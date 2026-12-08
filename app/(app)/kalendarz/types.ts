/**
 * Wydarzenie w kalendarzu trenera.
 *
 * Kalendarz czyta je wprost z tabeli `treningi` (bez RPC z frekwencją) — ekran
 * nie potrzebuje liczników obecności, a to one były najdroższą częścią
 * zapytania. Wybieramy tylko pola, które faktycznie rysujemy: notatki czy id
 * cyklu zostają w bazie, bo na tym ekranie nie mają zastosowania.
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
  druzyna_id: string;
  druzyna_nazwa: string | null;
  druzyna_kolor: string | null;
  druzyna_rocznik: number | null;
};

/** Mapa `data ISO -> wydarzenia dnia`, w której pracuje siatka kalendarza. */
export type MapaDni = Record<string, WydarzenieKalendarza[]>;

