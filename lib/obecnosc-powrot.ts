// ═══════════════════════════════════════════════════════════════
// Powrót z ekranu „Obecność" — tam, skąd przyszliśmy
// ---------------------------------------------------------------
// Strzałka wstecz stała na sztywno na `/kalendarz`, więc trener, który
// wszedł w obecność z pulpitu (karta „Obecność do sprawdzenia", lista
// nadchodzących, stopka na telefonie), po powrocie lądował w kalendarzu.
// Gubił w ten sposób miejsce pracy, w którym był.
//
// Ekran czyta więc `?powrot=` i mapuje go przez TABELĘ (a nie wprost
// z adresu z parametru) — dzięki temu parametr nie może wyprowadzić
// użytkownika poza aplikację. Nieznana wartość = kalendarz, czyli
// zachowanie sprzed zmiany.
// ═══════════════════════════════════════════════════════════════

/** Miejsca, z których wchodzi się w listę obecności. */
export type SkadPowrot = 'pulpit' | 'kalendarz' | 'statystyki';

export type CelPowrotu = {
  href: string;
  /** Pełne zdanie dla czytnika ekranu i podpowiedzi (title). */
  etykieta: string;
};

/**
 * Jedno źródło prawdy o powrocie: dokąd i jak to nazwać.
 * Klucze są celowo krótkie — trafiają do adresu (`?powrot=pulpit`).
 */
const CELE: Record<SkadPowrot, CelPowrotu> = {
  pulpit: { href: '/dashboard', etykieta: 'Wróć do pulpitu' },
  kalendarz: { href: '/kalendarz', etykieta: 'Wróć do kalendarza' },
  statystyki: { href: '/statystyki', etykieta: 'Wróć do statystyk' },
};

/**
 * Domyślne miejsce powrotu. Ekran obecności otwiera się też z kalendarza
 * (kafelek wydarzenia) i ze starych linków bez parametru — dla nich
 * zachowujemy dotychczasowe zachowanie.
 */
export const DOMYSLNY_POWROT: SkadPowrot = 'kalendarz';

/**
 * `?powrot=` z adresu → konkretny cel. Wartość spoza listy (albo jej brak)
 * daje domyślny kalendarz, więc ręcznie wpisany parametr nic nie psuje.
 */
export function powrotZObecnosci(param: string | string[] | null | undefined): CelPowrotu {
  const wartosc = Array.isArray(param) ? param[0] : param;
  // Jawne porównania zamiast `param in CELE`: klucz z prototypu („toString”)
  // przeszedłby taki test i zwrócił funkcję zamiast celu powrotu.
  if (wartosc === 'pulpit' || wartosc === 'kalendarz' || wartosc === 'statystyki') {
    return CELE[wartosc];
  }
  return CELE[DOMYSLNY_POWROT];
}

/**
 * Adres listy obecności z zaznaczonym miejscem powrotu.
 *
 * Dla kalendarza nie doklejamy parametru — to domyślne zachowanie, a krótszy
 * adres czyta się lepiej w pasku przeglądarki i w testach.
 */
export function linkObecnosci(id: number, skad: SkadPowrot = DOMYSLNY_POWROT): string {
  const baza = `/kalendarz/${id}/obecnosc`;
  return skad === DOMYSLNY_POWROT ? baza : `${baza}?powrot=${skad}`;
}
