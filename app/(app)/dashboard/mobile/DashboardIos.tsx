import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import { PodsumowanieDniaMobile } from './PodsumowanieDniaMobile';
import { StopkaMobile } from './StopkaMobile';
import { TydzienMobile } from './TydzienMobile';
import type { WlasciwosciPulpituMobile } from './typy';

/**
 * Mobilny pulpit trenera — wariant iOS.
 *
 * Poprawki dotyczące wyłącznie iPhone'a zmieniaj tutaj; Android ma osobny plik
 * `DashboardAndroid.tsx` (analogicznie do podziału `DashboardClient` na
 * desktopie). Klocki widoku zostają wspólne, a logika w
 * `lib/dashboard-prezentacja.ts`.
 *
 * Układ od góry: zajęcia do sprawdzenia, powitanie, lista dni od dzisiaj
 * w przód (`dniOdDzisiaj`) i dolne skróty `Kadra` / `Plan`.
 */
export function DashboardIos({
  dniISO,
  dzisISO,
  eventMap,
  attendanceToCheck,
  pigulki = {},
  druzyna = null,
  imieTrenera = null,
}: WlasciwosciPulpituMobile) {
  return (
    // Dolny odstęp: 8rem (128 px) + safe area. FAB „+” sięga 136 px od dołu
    // ekranu, a pływająca kapsuła nawigacji stoi niżej — zapas w `<main>`
    // (layout) i tutaj trzyma przyciski Kadra/Plan z dala od obu elementów.
    <div
      data-wariant-pulpitu="ios"
      className="pb-[calc(8rem_+env(safe-area-inset-bottom))]"
    >
      <PodsumowanieDniaMobile imieTrenera={imieTrenera} druzyna={druzyna} />

      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="mobile" />

      <TydzienMobile
        dniISO={dniISO}
        dzisISO={dzisISO}
        eventMap={eventMap}
        pigulki={pigulki}
      />

      <StopkaMobile />
    </div>
  );
}
