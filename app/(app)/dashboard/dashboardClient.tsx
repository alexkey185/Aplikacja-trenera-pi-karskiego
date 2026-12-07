'use client';

import { useState } from 'react';
import { getDzisISO } from '@/lib/dates';
import { sortujPoGodzinie, znajdzNajblizszeWydarzenie } from '@/lib/dashboard-prezentacja';
import { ObecnoscDoSprawdzenia } from '@/components/dashboard/ObecnoscDoSprawdzenia';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  StatsMap,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';
import { PodsumowanieDniaDesktop } from './desktop/PodsumowanieDniaDesktop';
import { SiatkaTygodnia } from './desktop/SiatkaTygodnia';
import { PanelBocznyDesktop } from './desktop/PanelBocznyDesktop';
import { ModalDnia } from './desktop/ModalDnia';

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
  stats,
  frekwencjaMiesiaca,
  godzinaTeraz,
  attendanceToCheck,
  deklaracje = {},
}: {
  initialDni: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  eventMap: Record<string, TreningZObecnoscia[]>;
  stats: StatsMap;
  frekwencjaMiesiaca: { obecni: number; total: number };
  godzinaTeraz: string;
  attendanceToCheck: AttendanceToCheck[];
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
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
  const najblizszeWydarzenie = znajdzNajblizszeWydarzenie(
    Object.values(eventMap).flat(),
    dzisStr,
    godzinaTeraz,
  );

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
          najblizszeWydarzenie={najblizszeWydarzenie}
          deklaracje={deklaracje}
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
      />

      <PanelBocznyDesktop
        eventMap={eventMap}
        dzisISO={dzisStr}
        frekwencjaMiesiaca={frekwencjaMiesiaca}
      />

      {isModalOpen && (
        <ModalDnia
          dataISO={selectedDate}
          wydarzenia={eventMap[selectedDate] ?? []}
          stats={stats}
          onZamknij={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
