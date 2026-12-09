import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import { addDays, parseISO, toISO } from '@/lib/dates';
import { sortujPoGodzinie, wybierzNadchodzace } from '@/lib/dashboard-prezentacja';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  DruzynaPulpitu,
  StatsMap,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';
import { PodsumowanieDniaMobile } from './mobile/PodsumowanieDniaMobile';
import { StopkaMobile } from './mobile/StopkaMobile';
import { TydzienMobile } from './mobile/TydzienMobile';

/**
 * Mobilny pulpit trenera.
 *
 * Ten plik jest już tylko kompozycją: logika (sortowanie, wybór najbliższego
 * wydarzenia, procent frekwencji, odmiana „wydarzeń”) siedzi w
 * `lib/dashboard-prezentacja.ts` i ma testy jednostkowe, a kawałki widoku
 * w `./mobile/*`. Wcześniej było tu ~500 linii zmieszanego markapu, obliczeń
 * i mapowania kolorów.
 */
export function DashboardMobile({
  dniISO,
  poniedzialekISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  eventMap,
  stats,
  frekwencjaMiesiaca,
  attendanceToCheck,
  deklaracje = {},
  druzyna = null,
  grafikWszystkichDruzyn = false,
}: {
  dniISO: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  /** Liczniki obecnych/nieobecnych per wydarzenie — widoczne przy każdym wierszu. */
  stats: StatsMap;
  frekwencjaMiesiaca: { obecni: number; total: number };
  attendanceToCheck: AttendanceToCheck[];
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
  druzyna?: DruzynaPulpitu | null;
  /** Lista dni i „Nadchodzące” obejmują wydarzenia wszystkich drużyn trenera. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const dzisiajEvents = sortujPoGodzinie(eventMap[dzisISO] ?? []);
  const wszystkieWydarzenia = Object.values(eventMap).flat();
  // Na mobile widoczny tydzień mają już dni w siatce, więc „Nadchodzące”
  // startują od dnia PO niedzieli — inaczej niedziela dublowałaby się na liście.
  const nadchodzace = wybierzNadchodzace(
    wszystkieWydarzenia,
    toISO(addDays(parseISO(niedzielaISO), 1)),
  );

  return (
    <div className="pb-28">
      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="mobile" />

      {jestWTygodniu && (
        <PodsumowanieDniaMobile
          dzisISO={dzisISO}
          dzisiajEvents={dzisiajEvents}
          deklaracje={deklaracje}
          druzyna={druzyna}
        />
      )}

      <TydzienMobile
        dniISO={dniISO}
        poniedzialekISO={poniedzialekISO}
        niedzielaISO={niedzielaISO}
        prevWeek={prevWeek}
        nextWeek={nextWeek}
        jestWTygodniu={jestWTygodniu}
        dzisISO={dzisISO}
        eventMap={eventMap}
        stats={stats}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />

      <StopkaMobile
        frekwencjaMiesiaca={frekwencjaMiesiaca}
        nadchodzace={nadchodzace}
        stats={stats}
        deklaracje={deklaracje}
        druzyna={druzyna}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />
    </div>
  );
}
