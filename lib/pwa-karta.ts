/**
 * Kontrakt karty instalacji PWA (`components/PWAInstallPrompt.tsx`).
 *
 * Logika widoczności i układ karty żyją tutaj, bo komponentu nie da się
 * wyrenderować w testach jednostkowych (brak jsdom w projekcie), a właśnie te
 * dwa elementy najłatwiej zepsuć przy okazji „drobnej” zmiany styli:
 *
 *  - karta musi być **nieprzezroczysta** i pełnej szerokości na telefonie,
 *    inaczej statystyki pod nią przebijają przez tło,
 *  - próg odwiedzin zależy od roli (i trener, i rodzic widzą kartę już od
 *    pierwszego wejścia),
 *  - karta nie może wrócić po instalacji, w trybie standalone ani przed
 *    upływem 30 dni od „Nie teraz”.
 *
 * Moduł jest czysty (żadnego `window`), więc testy działają w Node.
 */

export type WariantKartyInstalacji = 'trener' | 'rodzic';

/**
 * Karta pojawia się już przy pierwszym wejściu w panel — zarówno u rodzica,
 * jak i u trenera/kierownika. Rodzic przychodzi z linku zaproszenia i właśnie
 * wtedy ma motywację, a na iPhone bez instalacji push w ogóle nie działa, więc
 * czekanie na kolejną wizytę znaczy „może nigdy”. Trener też powinien zobaczyć
 * zachętę od razu po pierwszym zalogowaniu, zamiast odkładać instalację.
 */
export const PROG_ODWIEDZIN: Record<WariantKartyInstalacji, number> = {
  trener: 1,
  rodzic: 1,
};

/** Po „Nie teraz” karta wraca dopiero po miesiącu. */
export const DNI_ODROCZENIA = 30;

/**
 * Pozycja i szerokość karty.
 *
 * Na telefonie: pełna szerokość z marginesem 12 px (`inset-x-3`) i odstępem
 * nad `BottomNav` (5rem = 80 px, czyli 18 px nad 62-pikselową kapsułą).
 * Kapsuła stoi na `--nav-bottom` (`max(0px, var(--safe-bottom) - 0.75rem)`),
 * więc karta podnosi się razem z nią (`calc(5rem + var(--safe-bottom))`) i na
 * iPhonie nie wchodzi pod pasek. `z-[60]` kładzie kartę nad FAB-em (`z-40`), więc nie ma
 * ciasnego pudełka wciśniętego między ikonę a przyciski. Od `md` (gdy znika
 * dolna nawigacja) karta wraca do prawego dolnego rogu.
 *
 * Świadomie BEZ przeźroczystości (`/80`, `backdrop-blur`) — na jasnym motywie
 * treść pod kartą prześwitywała i czytała się jak rozmazany cień.
 */
export const KLASY_KARTY =
  'fixed inset-x-3 bottom-[calc(5rem_+_var(--safe-bottom))] z-[60] md:left-auto md:right-6 md:bottom-6 md:w-full md:max-w-sm';

/**
 * Rząd akcji karty. Poniżej 380 px przyciski idą w kolumnę — przy 150% tekstu
 * „Zainstaluj” i „Nie teraz” walczyły wtedy o każdy piksel i „Nie teraz”
 * wychodziło za kartę. Od 380 px wracają obok siebie, a `1fr auto` daje
 * głównej akcji całą wolną szerokość.
 */
export const KLASY_RZEDU_PRZYCISKOW =
  'mt-4 grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-[1fr_auto]';

/** Cel dotyku 44×44 px (Apple HIG) — także dla „X” w rogu karty. */
export const KLASY_ZAMKNIECIA =
  'absolute right-1 top-1 flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-overlay-1 hover:text-fg';

export const TYTUL_KARTY = 'Zainstaluj talent.';
export const OPIS_KARTY = 'Szybki dostęp z ekranu głównego, działa jak aplikacja.';
export const ETYKIETA_INSTALUJ = 'Zainstaluj';
export const ETYKIETA_NIE_TERAZ = 'Nie teraz';
export const ETYKIETA_PELNEJ_INSTRUKCJI = 'Jak to zrobić krok po kroku →';
export const ETYKIETA_ROZUMIEM = 'Rozumiem';

export type WarunkiKarty = {
  /** Po hydratacji — przed nią nie znamy ani odwiedzin, ani trybu standalone. */
  zamontowany: boolean;
  /** „Nie teraz” w tej sesji. */
  ukryty: boolean;
  /** `appinstalled` / `talent:app-installed`. */
  zainstalowano: boolean;
  /** Karta jest zachętą tylko na produkcji — nie zaśmieca dev i testów. */
  produkcja: boolean;
  odwiedziny: number;
  standalone: boolean;
  /** Znacznik `pwa_install_dismissed_at` młodszy niż 30 dni. */
  odrzucona: boolean;
  ios: boolean;
  maPrompt: boolean;
  wariant: WariantKartyInstalacji;
};

/**
 * Jedno miejsce decyzji „pokazać kartę?”. iOS nie ma `beforeinstallprompt`,
 * dlatego wystarcza mu sama platforma; Android/desktop czekają na zdarzenie.
 */
export function czyPokazacKarteInstalacji(warunki: WarunkiKarty): boolean {
  return (
    warunki.zamontowany &&
    !warunki.ukryty &&
    !warunki.zainstalowano &&
    warunki.produkcja &&
    warunki.odwiedziny >= PROG_ODWIEDZIN[warunki.wariant] &&
    !warunki.standalone &&
    !warunki.odrzucona &&
    (warunki.ios || warunki.maPrompt)
  );
}
