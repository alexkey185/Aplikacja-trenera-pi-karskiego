// ═══════════════════════════════════════════════════════════
// Walidacja identyfikatorów przychodzących z zewnątrz
//
// Ciasteczko `aktywna_druzyna` i parametr akcji są w rękach przeglądarki.
// Postgres odrzuci śmieć błędem `22P02` (invalid input syntax for type uuid),
// ale zanim to się stanie, zapytanie leci do bazy, a błąd trafia do UI jako
// „Nie udało się sprawdzić aktywnej drużyny: …”. Taniej sprawdzić kształt
// u siebie i po cichu zignorować wartość, której nikt rozsądny nie ustawi.
// ═══════════════════════════════════════════════════════════

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Czy wartość wygląda na UUID (v1–v8, dowolna wielkość liter). */
export function czyUuid(wartosc: unknown): wartosc is string {
  return typeof wartosc === 'string' && UUID.test(wartosc);
}
