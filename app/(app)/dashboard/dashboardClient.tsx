'use client';

import { useState } from 'react';
import { getDzisISO } from '@/lib/dates';
import { sortujPoGodzinie } from '@/lib/dashboard-prezentacja';
import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  DruzynaPulpitu,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';
import { PodsumowanieDniaDesktop } from './desktop/PodsumowanieDniaDesktop';
import { SiatkaTygodnia } from './desktop/SiatkaTygodnia';
import { PanelBocznyDesktop } from './desktop/PanelBocznyDesktop';
import { ModalDnia } from '@/components/ModalDnia';

/**
 * Desktopowy pulpit trenera (klient).
 *
 * Po podziale ten plik odpowiada już tylko za stan (wybrany dzień, otwarty
 * modal) i złożenie sekcji. Logika obliczeń siedzi w
 * `lib/dashboard-prezentacja.ts` (z testami), a kawałki widoku w `./desktop/*`.
 */
export function DashboardClient({
  initialDni,
  poniedzialekISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  eventMap,
  frekwencjaMiesiaca,
  attendanceToCheck,
  pigulki = {},
  druzyna = null,
  liczbaZawodnikow = null,
  imieTrenera = null,
  grafikWszystkichDruzyn = false,
}: {
  initialDni: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  eventMap: Record<string, TreningZObecnoscia[]>;
  frekwencjaMiesiaca: { obecni: number; total: number };
  attendanceToCheck: AttendanceToCheck[];
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  druzyna?: DruzynaPulpitu | null;
  /** Wielkość kadry aktywnej drużyny — pigułka w karcie powitania. */
  liczbaZawodnikow?: number | null;
  /** Imię trenera z metadanych konta — karta powitania mówi „Cześć, Adam!”. */
  imieTrenera?: string | null;
  /** Siatka i „Nadchodzące” pokazują wydarzenia wszystkich drużyn trenera. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const dzisStr = getDzisISO();
  const dzisWTygodniu = dzisStr >= poniedzialekISO && dzisStr <= niedzielaISO;
  const [wybranyDzien, setWybranyDzien] = useState<string>(() =>
    dzisWTygodniu ? dzisStr : poniedzialekISO,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Wybór dnia trzymamy „surowy”, a dzień spoza aktualnego tygodnia korygujemy
  // w trakcie renderu — bez efektu, który wcześniej dublował render.
  const selectedDate =
    wybranyDzien < poniedzialekISO || wybranyDzien > niedzielaISO
      ? dzisWTygodniu
        ? dzisStr
        : poniedzialekISO
      : wybranyDzien;

  const wydarzeniaDzis = sortujPoGodzinie(eventMap[dzisStr] ?? []);

  const handleDayClick = (dataISO: string) => {
    setWybranyDzien(dataISO);
    setIsModalOpen(true);
  };

  return (
    <div>
      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="desktop" />

      {jestWTygodniu && (
        <PodsumowanieDniaDesktop
          dzisISO={dzisStr}
          wydarzeniaDzis={wydarzeniaDzis}
          druzyna={druzyna}
          liczbaZawodnikow={liczbaZawodnikow}
          imieTrenera={imieTrenera}
        />
      )}

      <SiatkaTygodnia
        dniISO={initialDni}
        poniedzialekISO={poniedzialekISO}
        niedzielaISO={niedzielaISO}
        prevWeek={prevWeek}
        nextWeek={nextWeek}
        jestWTygodniu={jestWTygodniu}
        dzisISO={dzisStr}
        selectedDate={selectedDate}
        eventMap={eventMap}
        onWybierzDzien={handleDayClick}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />

      <PanelBocznyDesktop
        eventMap={eventMap}
        dzisISO={dzisStr}
        frekwencjaMiesiaca={frekwencjaMiesiaca}
        druzyna={druzyna}
        pigulki={pigulki}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />

      {isModalOpen && (
        <ModalDnia
          dataISO={selectedDate}
          wydarzenia={eventMap[selectedDate] ?? []}
          onZamknij={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
