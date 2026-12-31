/**
 * Odmiana „zawodnik” po liczbie (UX: pigułka z liczbą kadry).
 *
 * Nagłówek „Kadra” nie mówił, ile osób jest pod nim — a to pierwsza rzecz,
 * po którą trener patrzy na tym ekranie. Pigułka „18 zawodników” potrzebuje
 * poprawnej formy, bo „18 zawodnik” czyta się jak błąd, a liczba zmienia się
 * przy każdym dodaniu i usunięciu zawodnika.
 *
 * Zasada polskiej odmiany po liczbie:
 *  • 1 → „zawodnik”,
 *  • końcówka 2–4 poza 12–14 → „zawodnicy” (2, 3, 4, 22, 103),
 *  • reszta (0, 5–21, 25–31…) → „zawodników”.
 *
 * Liczby ujemne i ułamki sprowadzamy do liczby całkowitej z wartością
 * bezwzględną — funkcja ma opisywać stan listy, nie walidować wejścia.
 */
export function odmianaZawodnikow(liczba: number): string {
  return formaLiczby(liczba, 'zawodnik', 'zawodnicy', 'zawodników');
}

/**
 * Ta sama reguła dla dowolnego rzeczownika — ekran `/statystyki` i raport PDF
 * odmieniają „drużyna”, „trening”, „mecz”, „zajęcia” i „wpis”. Wcześniej
 * widok klubu pisał „3 drużyn”, a ranking „1 zawodników”.
 */
export function formaLiczby(liczba: number, jeden: string, kilka: string, wiele: string): string {
  const n = Math.abs(Math.trunc(liczba));
  if (n === 1) return jeden;

  const ostatnia = n % 10;
  const dwieOstatnie = n % 100;
  const formaMnoga = ostatnia >= 2 && ostatnia <= 4;
  const wyjatekNastek = dwieOstatnie >= 12 && dwieOstatnie <= 14;

  return formaMnoga && !wyjatekNastek ? kilka : wiele;
}

/**
 * Liczba razem z odmienionym rzeczownikiem: `odmien(3, 'drużyna', 'drużyny',
 * 'drużyn')` → „3 drużyny”. Wstawiamy to tam, gdzie liczba stoi w zdaniu
 * obok rzeczownika (podpisy kafli, nagłówki list, raport A4).
 */
export function odmien(
  liczba: number,
  jeden: string,
  kilka: string,
  wiele: string,
): string {
  return `${liczba} ${formaLiczby(liczba, jeden, kilka, wiele)}`;
}
