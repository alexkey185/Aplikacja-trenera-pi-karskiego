import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import { addDays, parseISO, toISO } from '@/lib/dates';
import { sortujPoGodzinie, wybierzNadchodzace } from '@/lib/dashboard-prezentacja';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  DruzynaPulpitu,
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
 *
 * Układ od góry: zajęcia do sprawdzenia, powitanie (samo powitanie z licznikiem
 * wydarzeń — bez listy, bo dzisiejszy dzień otwiera tydzień poniżej), lista dni
 * od dzisiaj w przód (`dniOdDzisiaj`), frekwencja miesiąca, „Nadchodzące”
 * i skróty.
 */
export function DashboardMobile({
  dniISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  eventMap,
  frekwencjaMiesiaca,
  attendanceToCheck,
  pigulki = {},
  druzyna = null,
  imieTrenera = null,
  grafikWszystkichDruzyn = false,
}: {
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
          druzyna={druzyna}
          imieTrenera={imieTrenera}
        />
      )}

      <TydzienMobile
        dniISO={dniISO}
        prevWeek={prevWeek}
        nextWeek={nextWeek}
        jestWTygodniu={jestWTygodniu}
        dzisISO={dzisISO}
        eventMap={eventMap}
        pigulki={pigulki}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />

      <StopkaMobile
        frekwencjaMiesiaca={frekwencjaMiesiaca}
        nadchodzace={nadchodzace}
        pigulki={pigulki}
        druzyna={druzyna}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />
    </div>
  );
}
