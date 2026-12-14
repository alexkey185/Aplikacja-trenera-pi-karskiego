import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import { addDays, parseISO, toISO } from '@/lib/dates';
import { wybierzNadchodzace } from '@/lib/dashboard-prezentacja';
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
 * Układ od góry: zajęcia do sprawdzenia, powitanie (samo powitanie z datą —
 * bez licznika i listy, bo dzisiejszy dzień otwiera tydzień poniżej), lista dni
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
  const wszystkieWydarzenia = Object.values(eventMap).flat();
  // Na mobile widoczny tydzień mają już dni w siatce, więc „Nadchodzące”
  // startują od dnia PO niedzieli — inaczej niedziela dublowałaby się na liście.
  const nadchodzace = wybierzNadchodzace(
    wszystkieWydarzenia,
    toISO(addDays(parseISO(niedzielaISO), 1)),
  );

  return (
    // pb-32: FAB „+” stoi na `bottom-[calc(88px+var(--safe-bottom))]` (88 px
    // + safe area) i ma 56 px wysokości, więc sięga 144 px od dołu ekranu.
    // Przy mniejszym paddingu ostatnie wiersze (np. niedzielne „wolne”)
    // kończyły się pod przyciskiem i nie dało się ich przewinąć nad niego.
    <div className="pb-32">
      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="mobile" />

      {jestWTygodniu && (
        <PodsumowanieDniaMobile
          dzisISO={dzisISO}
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
