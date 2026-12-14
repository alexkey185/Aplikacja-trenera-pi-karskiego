import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  DruzynaPulpitu,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';

/**
 * Propsy wspólne dla obu mobilnych wariantów pulpitu — Androida i iOS.
 *
 * Widoki są osobnymi plikami (`DashboardAndroid.tsx`, `DashboardIos.tsx`),
 * żeby poprawkę jednej platformy dało się zrobić bez ruszania drugiej;
 * kontrakt propsów zostaje jeden, więc `page.tsx` nie musi znać różnic.
 */
export type WlasciwosciPulpituMobile = {
  dniISO: string[];
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  frekwencjaMiesiaca: { obecni: number; total: number };
  attendanceToCheck: AttendanceToCheck[];
  /** Pigułki frekwencji per wydarzenie — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  druzyna?: DruzynaPulpitu | null;
  /** Imię trenera z metadanych konta — karta powitania mówi „Cześć, Adam!”. */
  imieTrenera?: string | null;
  /** Lista dni i „Nadchodzące” obejmują wydarzenia wszystkich drużyn trenera. */
  grafikWszystkichDruzyn?: boolean;
};
