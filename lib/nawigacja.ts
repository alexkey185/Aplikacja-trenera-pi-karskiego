/**
 * Która pozycja dolnej nawigacji jest aktywna.
 *
 * Cztery ikony kapsuły odpowiadają czterem trasaom, a piąty przycisk „Więcej”
 * otwiera arkusz z Sezonem, Drużynami i Ustawieniami (`PozycjaWiecej`) —
 * arkusz liczy swoje podświetlenie z tych samych `href`-ów, więc aliasy niżej
 * działają dla obu miejsc. Kierownik ma w arkuszu także Klub (`pokazKlub`),
 * który jest zwykłą pozycją `ITEMS.klub` — `/klub` i jego podstrony świecą
 * bez aliasu, bo `pathname` zgadza się z `href` wprost.
 *
 * Część ekranów to podstrony cudzej sekcji: karta zawodnika (`/zawodnicy/12`),
 * dodawanie (`/zawodnicy/nowy`) i import (`/zawodnicy/import`) są częścią
 * kadry, choć nie zaczynają się od `/kadra`, a `/profil` (karta konta
 * z paskiem bocznym) należy do Ustawień. Bez aliasu trener wchodził w kartę
 * zawodnika i wszystkie ikony gasły — nie było widać, w której sekcji
 * aplikacji jest.
 *
 * Funkcja jest czysta (żadnego `usePathname`), więc testuje się w Node.
 */

/**
 * Podstrony przypisane do pozycji paska: klucz to `href` z `ITEMS`,
 * wartość — prefiksy tras, które mają tę pozycję podświetlać.
 */
const ALIASY_SEKCJI: Readonly<Record<string, readonly string[]>> = {
  '/kadra': ['/zawodnicy'],
  '/ustawienia': ['/profil'],
};

/** Czy `pathname` leży w `sciezka` albo głębiej (`/kadra`, `/kadra/...`). */
function pasuje(pathname: string, sciezka: string): boolean {
  return pathname === sciezka || pathname.startsWith(`${sciezka}/`);
}

/**
 * `true`, gdy pozycja o `href` ma być wyróżniona na danej ścieżce.
 *
 * `pathname` może być `null` (pierwsze renderowanie), wtedy nic nie jest
 * aktywne — lepiej brak podświetlenia niż migotanie na złej pozycji.
 */
export function czyPozycjaAktywna(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pasuje(pathname, href)) return true;

  const aliasy = ALIASY_SEKCJI[href];
  return aliasy ? aliasy.some((alias) => pasuje(pathname, alias)) : false;
}
