import {
  LayoutDashboard,
  Calendar,
  Users,
  BarChart3,
  Settings,
  Trophy,
  Shield,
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
      ITEMS.teams,
      ITEMS.settings,
    ],
  },
];

/** Pięć zakładek pływającej kapsuły na telefonie — wspólna kolejność dla obu platform. */
export const MOBILNE_POZYCJE = [
  ITEMS.dashboard,
  ITEMS.squad,
  ITEMS.calendar,
  ITEMS.stats,
  ITEMS.settings,
];

/** Propsy, które `BottomNav` przekazuje do wariantu mobilnego Androida albo iOS. */
export type WlasciwosciNawigacjiMobilnej = {
  aktywnaPozycja: (href: string) => boolean;
  wybierz: (href: string) => void;
};
