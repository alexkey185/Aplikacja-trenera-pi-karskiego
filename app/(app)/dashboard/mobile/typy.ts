import type { ReactNode } from 'react';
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
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  attendanceToCheck: AttendanceToCheck[];
  /** Pigułki frekwencji per wydarzenie — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  druzyna?: DruzynaPulpitu | null;
  /** Imię trenera z metadanych konta — karta powitania mówi „Cześć, Adam!”. */
  imieTrenera?: string | null;
  /**
   * Pasek ogłoszeń kadry (element z `page.tsx`). Stoi pod kartą „Dziś”
   * i przed kolejnymi dniami tygodnia — nigdy nad powitaniem.
   */
  pasekOgloszen?: ReactNode;
};
