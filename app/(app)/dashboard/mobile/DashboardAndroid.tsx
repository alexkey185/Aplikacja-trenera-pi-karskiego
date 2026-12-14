import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import { addDays, parseISO, toISO } from '@/lib/dates';
import { wybierzNadchodzace } from '@/lib/dashboard-prezentacja';
import { PodsumowanieDniaMobile } from './PodsumowanieDniaMobile';
import { StopkaMobile } from './StopkaMobile';
import { TydzienMobile } from './TydzienMobile';
import type { WlasciwosciPulpituMobile } from './typy';

/**
 * Mobilny pulpit trenera — wariant ANDROID.
 *
 * Poprawki dotyczące wyłącznie Androida zmieniaj tutaj; iPhone ma osobny plik
 * `DashboardIos.tsx` (analogicznie do podziału `DashboardClient` na desktopie).
 * Klocki widoku (`PodsumowanieDniaMobile`, `TydzienMobile`, `StopkaMobile`)
 * zostają wspólne, a logika (sortowanie, wybór najbliższego wydarzenia,
 * procent frekwencji, odmiana „wydarzeń”) siedzi w `lib/dashboard-prezentacja.ts`.
 *
 * Układ od góry: zajęcia do sprawdzenia, powitanie, lista dni od dzisiaj
 * w przód (`dniOdDzisiaj`), frekwencja miesiąca, „Nadchodzące” i skróty.
 */
export function DashboardAndroid({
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
}: WlasciwosciPulpituMobile) {
  const wszystkieWydarzenia = Object.values(eventMap).flat();
  // Na mobile widoczny tydzień mają już dni w siatce, więc „Nadchodzące”
  // startują od dnia PO niedzieli — inaczej niedziela dublowałaby się na liście.
  const nadchodzace = wybierzNadchodzace(
    wszystkieWydarzenia,
    toISO(addDays(parseISO(niedzielaISO), 1)),
  );

  return (
    // pb-32: FAB „+” stoi na `bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+66px)]`
    // i ma 48 px wysokości, więc bez safe area sięga 122 px od dołu ekranu
    // (z safe area: 114 px + inset). Przy mniejszym paddingu ostatnie wiersze
    // kończyły się pod przyciskiem i nie dało się ich przewinąć nad niego.
    <div data-wariant-pulpitu="android" className="pb-32">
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
