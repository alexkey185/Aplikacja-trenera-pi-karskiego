import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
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
 * zostają wspólne, a logika (kolejność dni, sortowanie, odmiana „wydarzeń”)
 * siedzi w `lib/dashboard-prezentacja.ts`.
 *
 * Układ od góry: zajęcia do sprawdzenia, powitanie, lista dni od dzisiaj
 * w przód (`dniOdDzisiaj`) i dolne skróty `Kadra` / `Plan`.
 */
export function DashboardAndroid({
  dniISO,
  dzisISO,
  eventMap,
  attendanceToCheck,
  pigulki = {},
  druzyna = null,
  imieTrenera = null,
  pasekOgloszen = null,
}: WlasciwosciPulpituMobile) {
  return (
    // Dolny odstęp: 8rem (128 px). FAB „+” sięga 128 px od dołu ekranu
    // (72 px od dolnej krawędzi + 56 px wysokości), a pływająca kapsuła
    // nawigacji stoi niżej — zapas w `<main>` (layout) i tutaj trzyma
    // przyciski Kadra/Plan z dala od obu elementów.
    <div
      data-wariant-pulpitu="android"
      className="pb-[8rem]"
    >
      <PodsumowanieDniaMobile imieTrenera={imieTrenera} druzyna={druzyna} />

      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="mobile" />

      <TydzienMobile
        dniISO={dniISO}
        dzisISO={dzisISO}
        eventMap={eventMap}
        pigulki={pigulki}
        pasekOgloszen={pasekOgloszen}
      />

      <StopkaMobile />
    </div>
  );
}
