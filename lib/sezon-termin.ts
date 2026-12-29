/**
 * Kiedy mecz się już zaczął — liczone w strefie `Europe/Warsaw`.
 *
 * Lista sezonu rozróżnia trzy stany karty meczu: rozegrany z wynikiem,
 * rozegrany bez wyniku (zaległy — trzeba go uzupełnić) i zaplanowany
 * (przyszły — nie krzyczy tak samo jak zaległy). Do tego trzeba porównać
 * `data` + `godzina` z bazy z „teraz”, ale w czasie polskim, a nie serwera:
 * Vercel chodzi w UTC, więc mecz o 23:30 UTC to jeszcze ten sam dzień
 * w Warszawie, a mecz o 00:30 czasu polskiego to na serwerze poprzedni dzień.
 *
 * Bez biblioteki dat: `Intl.DateTimeFormat` z `timeZone: 'Europe/Warsaw'`
 * i szwedzkim układem (`sv-SE`) daje od razu `RRRR-MM-DD GG:MM`, czyli napis,
 * który porównuje się leksykograficznie tak samo jak ISO. Funkcja jest czysta
 * (bez Supabase i Reacta), więc ma testy jednostkowe — także dla zmiany czasu.
 */

/** Strefa, w której mieszka trener i w której zapisane są godziny zajęć. */
export const STREFA_MECZU = 'Europe/Warsaw';

const FORMAT_CZASU = new Intl.DateTimeFormat('sv-SE', {
  timeZone: STREFA_MECZU,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** „Teraz” jako napis `RRRR-MM-DDTHH:MM` w czasie warszawskim. */
export function czasWarszawski(teraz: Date): string {
  return FORMAT_CZASU.format(teraz).replace(' ', 'T');
}

/**
 * Termin wydarzenia w tym samym formacie co `czasWarszawski`.
 * `godzina` z bazy ma sekundy (`11:00:00`) — porównujemy tylko godziny i minuty.
 */
export function terminWydarzenia(data: string, godzina: string): string {
  return `${data}T${godzina.slice(0, 5)}`;
}

/**
 * Czy wydarzenie już się zaczęło (jest „rozegrane” bez wyniku)?
 *
 * Równość (start co do minuty) traktujemy jak jeszcze zaplanowane — trener
 * wpisuje wynik po meczu, nie w jego pierwszej minucie. Dzięki temu karta
 * nie zmienia wyglądu w trakcie meczu.
 */
export function wydarzenieZakonczone(
  data: string,
  godzina: string,
  teraz: Date = new Date(),
): boolean {
  return terminWydarzenia(data, godzina) < czasWarszawski(teraz);
}
