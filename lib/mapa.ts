/**
 * Link do Map Google dla miejsca wydarzenia (UX).
 *
 * Rodzic widzi „Orlik, ul. Sportowa 1” i musi sam przeklejać to do map —
 * na telefonie oznacza to wyjście z aplikacji, otwarcie Map, wpisanie adresu.
 * Link prowadzi od razu do wyszukania tego, co trener wpisał w `miejsce`:
 * pełny adres otwiera pinezkę, nazwa obiektu (“Hala Społem”) — wynik
 * wyszukiwania. Nie udajemy, że znamy współrzędne, bo ich nie mamy.
 *
 * `api=1` to oficjalny wariant URL Map Google (działa na Androidzie, iOS
 * i w przeglądarce), a `encodeURIComponent` chroni polskie znaki i znaki
 * zapytania, których trener może użyć w adresie.
 *
 * Funkcja jest czysta i bez `server-only`, bo woła ją także kafelek
 * wydarzenia (`components/EventCard.tsx`, komponent klienta).
 */
export function linkDoMapy(miejsce: string | null | undefined): string | null {
  const cel = miejsce?.replace(/\s+/g, ' ').trim();
  if (!cel) return null;

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cel)}`;
}
