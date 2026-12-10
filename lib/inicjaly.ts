/**
 * Inicjały zawodnika — zapas dla awatara, gdy nie ma numeru na koszulce.
 *
 * „Jan Nowak” → „JN”. Sam myślnik w kolorowym kwadracie czytał się jak
 * brakująca ikona albo błąd wczytywania danych, więc każde miejsce, które
 * pokazuje numer (karta zawodnika u trenera, panel i karta dziecka u rodzica,
 * listy obecności), ma ten sam zapas.
 *
 * Funkcja jest czysta i wspólna dla serwera i klienta — wcześniej ten sam
 * jednolinijkowiec był kopiowany w czterech komponentach i tylko w części
 * z nich podnosił litery do wielkich.
 */
export function inicjalyZawodnika(imie: string, nazwisko: string): string {
  const inicjalImienia = imie.trim().charAt(0);
  const inicjalNazwiska = nazwisko.trim().charAt(0);
  return `${inicjalImienia}${inicjalNazwiska}`.toUpperCase();
}
