import {
  LayoutDashboard,
  Calendar,
  Users,
  BarChart3,
  Settings,
  Trophy,
  Shield,
  Building2,
} from 'lucide-react';

/**
 * Dane nawigacji trenera współdzielone przez sidebar (desktop) i oba warianty
 * mobilne (Android / iOS). Same pozycje i podpisy muszą być identyczne na
 * każdej platformie — różnią się tylko pliki widoku, żeby poprawki dało się
 * robić osobno.
 */

/**
 * Dane zalogowanego użytkownika i jego rola w AKTYWNEJ drużynie.
 *
 * Przychodzą z `app/(app)/layout.tsx` (te same zapytania, które layout już
 * wykonuje: `getAuthUser()` + `getActiveDruzyna()`), więc karta w pasku
 * bocznym nie dokłada ani jednej rundy do Supabase.
 */
export type UzytkownikNawigacji = {
  imie: string;
  nazwisko: string;
  email: string | null;
  rola: 'admin' | 'trener' | 'rodzic' | null;
};

export const ITEMS = {
  dashboard: { href: '/dashboard', label: 'Pulpit', short: 'Pulpit', icon: LayoutDashboard },
  teams: { href: '/druzyny', label: 'Drużyny', short: 'Drużyny', icon: Shield },
  squad: { href: '/kadra', label: 'Kadra', short: 'Kadra', icon: Users },
  calendar: { href: '/kalendarz', label: 'Kalendarz', short: 'Plan', icon: Calendar },
  season: { href: '/sezon', label: 'Sezon', short: 'Sezon', icon: Trophy },
  stats: { href: '/statystyki', label: 'Dane', short: 'Dane', icon: BarChart3 },
  settings: { href: '/ustawienia', label: 'Ustawienia', short: 'Opcje', icon: Settings },
  // Pozycja widoczna wyłącznie dla kierowników (właściciel lub `admin`
  // w co najmniej jednej drużynie) — i sidebar, i arkusz „Więcej” filtrują ją
  // flagą `pokazKlub` z layoutu `(app)`. Na telefonie nie ma 6. ikony w dolnej
  // kapsule, więc Klub trafia do arkusza pod przyciskiem „Więcej” (obok Sezonu,
  // Drużyn i Ustawień) — wcześniej kierownik nie miał na telefonie żadnego
  // wejścia do modułu poza linkami na `/druzyny` i w `/ustawienia`.
  klub: { href: '/klub', label: 'Klub', short: 'Klub', icon: Building2 },
};

/**
 * Etykieta roli w aktywnej drużynie. Właściciel drużyny jest zawsze adminem
 * (`resolveDruzynaRola`), więc `admin` pokazujemy jako „Kierownik”.
 */
export function etykietaRoli(rola: UzytkownikNawigacji['rola']): string | null {
  if (rola === 'admin') return 'Kierownik';
  if (rola === 'trener') return 'Trener';
  if (rola === 'rodzic') return 'Rodzic';
  return null;
}

export function inicjalyUzytkownika(imie: string, nazwisko: string, email: string | null): string {
  const pierwsze = imie.trim().charAt(0);
  const drugie = nazwisko.trim().charAt(0);
  const zNazwiska = `${pierwsze}${drugie}`.toUpperCase();
  if (zNazwiska) return zNazwiska;
  return (email?.trim().charAt(0) ?? '?').toUpperCase();
}

export const NAV_GROUPS = [
  {
    title: 'GŁÓWNE',
    items: [
      ITEMS.dashboard,
      ITEMS.squad,
    ],
  },
  {
    title: 'TRENING',
    items: [
      ITEMS.calendar,
      ITEMS.season,
      ITEMS.stats,
    ],
  },
  {
    title: 'KONTO',
    items: [
      ITEMS.klub,
      ITEMS.teams,
      ITEMS.settings,
    ],
  },
];

/**
 * Pozycje schowane pod piątym przyciskiem kapsuły („Więcej”) — arkusz
 * `PozycjaWiecej`. Kolejność od najczęstszych: Sezon, Drużyny, Klub, Ustawienia.
 *
 * Wcześniej Ustawienia były piątą, bezpośrednią zakładką, a Sezon i Drużyny
 * nie miały na telefonie żadnego wejścia poza `/dashboard`. Arkusz mieści
 * wszystkie sekcje w jednym tapnięciu i nie ścina podpisów w kapsule.
 *
 * Klub jest na liście, ale dla kogoś, kto nie jest kierownikiem żadnej drużyny,
 * znika — patrz `pozycjeArkuszaWiecej()`. Lista zostaje źródłem prawdy dla
 * kolejności i podpisów, a filtr stoi w jednym miejscu, tak jak w sidebarze
 * (`BottomNav` filtruje `NAV_GROUPS` tą samą flagą `pokazKlub`).
 */
export const WIECEJ_POZYCJE = [
  ITEMS.season,
  ITEMS.teams,
  ITEMS.klub,
  ITEMS.settings,
];

/**
 * Pozycje arkusza „Więcej” dla konkretnego użytkownika.
 *
 * `pokazKlub` przychodzi z layoutu `(app)` (kierownik choćby jednej drużyny) —
 * ta sama wartość, którą `BottomNav` filtruje sidebar, więc telefon i desktop
 * nie mogą się rozjechać. Osoba bez roli `admin` nie widzi „Klub” w arkuszu
 * w ogóle (a nie widzi go też jako wyszarzonej pozycji, bo moduł i tak
 * przekieruje ją na `/druzyny`).
 */
export function pozycjeArkuszaWiecej(pokazKlub: boolean) {
  return pokazKlub
    ? WIECEJ_POZYCJE
    : WIECEJ_POZYCJE.filter((pozycja) => pozycja.href !== ITEMS.klub.href);
}

/**
 * Cztery zakładki pływającej kapsuły na telefonie — wspólna kolejność dla obu
 * platform. Piąte miejsce w siatce zajmuje przycisk „Więcej” (`PozycjaWiecej`),
 * więc `grid-cols-5` zostaje bez zmian.
 */
export const MOBILNE_POZYCJE = [
  ITEMS.dashboard,
  ITEMS.squad,
  ITEMS.calendar,
  ITEMS.stats,
];

/** Propsy, które `BottomNav` przekazuje do wariantu mobilnego Androida albo iOS. */
export type WlasciwosciNawigacjiMobilnej = {
  aktywnaPozycja: (href: string) => boolean;
  wybierz: (href: string) => void;
  /**
   * Czy w arkuszu „Więcej” pokazać pozycję „Klub” (kierownik choćby jednej
   * drużyny). Wymagane, a nie opcjonalne: brak flagi miałby znaczyć „ukryj
   * Klub”, więc nowy wariant kapsuły nie może jej po cichu zgubić.
   */
  pokazKlub: boolean;
};
