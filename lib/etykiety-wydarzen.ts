/**
 * Polskie nazwy typów wydarzeń i komunikaty po zapisie.
 *
 * `typ` w bazie to klucz (`trening`, `mecz`, …), a w interfejsie potrzebujemy
 * mianownika. Do tej pory toast po zapisie miał na sztywno „Trening zapisany”,
 * więc trener zapisujący mecz dostawał komunikat o treningu. Wspólne źródło
 * nazw niżej zamyka to raz na zawsze — także dla nowego typu wydarzenia.
 */
export const NAZWA_TYPU_WYDARZENIA: Record<string, string> = {
  trening: 'Trening',
  mecz: 'Mecz',
  sparing: 'Sparing',
  turniej: 'Turniej',
};

/**
 * „Trening zapisany”, „Mecz zapisany”… — wszystkie cztery typy są rodzaju
 * męskiego, więc jedna forma czasownika wystarcza. Dla nieznanego typu
 * (np. stare wydarzenie z kluczem, którego już nie znamy) zostaje forma
 * neutralna: „Wydarzenie zapisane” — inaczej wyszłoby „Wydarzenie zapisany”.
 */
export function komunikatZapisania(typ: string): string {
  const nazwa = NAZWA_TYPU_WYDARZENIA[typ];
  return nazwa ? `${nazwa} zapisany` : 'Wydarzenie zapisane';
}

/** To samo po dodaniu: „Turniej dodany” zamiast „Trening dodany”. */
export function komunikatDodania(typ: string): string {
  const nazwa = NAZWA_TYPU_WYDARZENIA[typ];
  return nazwa ? `${nazwa} dodany` : 'Wydarzenie dodane';
}
