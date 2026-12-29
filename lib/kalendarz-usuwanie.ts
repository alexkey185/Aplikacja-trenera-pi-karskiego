/**
 * Natychmiastowe chowanie usuniętych wydarzeń z widoku Planu.
 *
 * Po potwierdzeniu usunięcia w modalu dnia serwer kasuje wiersz (albo całą
 * serię po `cykl_id`) i woła `revalidateKalendarz()`, a klient `router.refresh()`.
 * Odpowiedź z bazy wraca jednak dopiero po chwili — do tego czasu modal dnia
 * (i siatka miesiąca) trzymały stare `wydarzenia` z propsów, więc usunięte
 * wydarzenie „widniało” w otwartym oknie i w kropkach dni, a licznik miesiąca
 * się nie zmieniał. Zamiast czekać na odświeżenie, zapamiętujemy zakres
 * usunięcia lokalnie i filtrujemy listę od razu.
 *
 * Funkcja jest czysta (bez Reacta i Supabase), więc ma testy jednostkowe.
 */

/** Co dokładnie zniknęło: pojedyncze wydarzenie albo cała seria (`cykl_id`). */
export type UsunieteWydarzenie = {
  /** Identyfikator klikniętego wydarzenia (zawsze usuwane). */
  id: number;
  /**
   * `cykl_id` tylko przy usuwaniu całej serii — wtedy z widoku znikają
   * wszystkie wystąpienia cyklu, a nie jeden dzień. `null` = usunięto jeden dzień.
   */
  cyklId: string | null;
};

type WierszZCyklem = {
  id: number;
  cykl_id: string | null;
};

/**
 * Lista wydarzeń bez tych, które użytkownik właśnie usunął.
 *
 * Kolejność i pozostałe wiersze zostają nietknięte (ta sama tablica, jeśli
 * nic nie wypadło), żeby siatka i liczniki nie przeliczały się bez powodu.
 */
export function filtrujUsuniete<T extends WierszZCyklem>(
  wydarzenia: readonly T[],
  usuniete: readonly UsunieteWydarzenie[],
): readonly T[] {
  if (usuniete.length === 0) return wydarzenia;

  const zostawione = wydarzenia.filter(
    (wydarzenie) =>
      !usuniete.some(
        (usunieteWydarzenie) =>
          usunieteWydarzenie.id === wydarzenie.id ||
          (usunieteWydarzenie.cyklId !== null &&
            wydarzenie.cykl_id === usunieteWydarzenie.cyklId),
      ),
  );

  return zostawione.length === wydarzenia.length ? wydarzenia : zostawione;
}
