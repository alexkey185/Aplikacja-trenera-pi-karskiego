'use client';

import { useState, type ReactNode } from 'react';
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
import { KartaDzisiaj } from './desktop/KartaDzisiaj';
import { PanelBocznyDesktop } from './desktop/PanelBocznyDesktop';
import { ModalDnia } from '@/components/ModalDnia';

/**
 * Desktopowy pulpit trenera (klient).
 *
 * Po podziale ten plik odpowiada już tylko za stan (wybrany dzień, otwarty
 * modal) i złożenie sekcji. Logika obliczeń siedzi w
 * `lib/dashboard-prezentacja.ts` (z testami), a kawałki widoku w `./desktop/*`.
 *
 * Okno 7 dni jest wyśrodkowane na `srodekOknaISO` (domyślnie dziś), więc
 * dzisiejszy dzień stoi zawsze na środku siatki. Gdy trener przewinie okno
 * strzałkami, powitanie i karta „DZISIAJ” znikają — opisują wyłącznie dziś,
 * a nagłówek siatki pokazuje wtedy link „Wróć do dziś”.
 */
export function DashboardClient({
  dniISO,
  pierwszyDzienISO,
  ostatniDzienISO,
  srodekOknaISO,
  prevOkno,
  nextOkno,
  eventMap,
  frekwencjaMiesiaca,
  attendanceToCheck,
  pigulki = {},
  druzyna = null,
  liczbaZawodnikow = null,
  imieTrenera = null,
  grafikWszystkichDruzyn = false,
  pasekOgloszen = null,
}: {
  /** Dokładnie 7 dni wyświetlanego okna (od `pierwszyDzienISO` do `ostatniDzienISO`). */
  dniISO: string[];
  pierwszyDzienISO: string;
  ostatniDzienISO: string;
  /** Dzień na środku okna — `?w=` zmienia go o tydzień. */
  srodekOknaISO: string;
  /** Wartości `?w=` dla strzałek ‹ ›. */
  prevOkno: string;
  nextOkno: string;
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
  /**
   * Pasek ogłoszeń kadry (gotowy element z `page.tsx`). Slot, a nie komponent
   * z propsami, bo ten sam wiersz renderuje też widok mobilny — w obu układach
   * musi stać POD sekcją „Dziś”, żeby powitanie i dzisiejsze zajęcia były
   * zawsze na samej górze widoku.
   */
  pasekOgloszen?: ReactNode;
}) {
  const dzisStr = getDzisISO();
  const dzisWOknie = dzisStr >= pierwszyDzienISO && dzisStr <= ostatniDzienISO;
  const [wybranyDzien, setWybranyDzien] = useState<string>(() =>
    dzisWOknie ? dzisStr : srodekOknaISO,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Wybór dnia trzymamy „surowy”, a dzień spoza aktualnego okna korygujemy
  // w trakcie renderu — bez efektu, który wcześniej dublował render.
  const selectedDate =
    wybranyDzien < pierwszyDzienISO || wybranyDzien > ostatniDzienISO
      ? dzisWOknie
        ? dzisStr
        : srodekOknaISO
      : wybranyDzien;

  const wydarzeniaDzis = sortujPoGodzinie(eventMap[dzisStr] ?? []);

  const handleDayClick = (dataISO: string) => {
    setWybranyDzien(dataISO);
    setIsModalOpen(true);
  };

  return (
    <div>
      <ObecnoscDoSprawdzenia wydarzenia={attendanceToCheck} wariant="desktop" />

      {dzisWOknie && (
        <PodsumowanieDniaDesktop
          dzisISO={dzisStr}
          wydarzeniaDzis={wydarzeniaDzis}
          druzyna={druzyna}
          liczbaZawodnikow={liczbaZawodnikow}
          imieTrenera={imieTrenera}
        />
      )}

      <SiatkaTygodnia
        dniISO={dniISO}
        pierwszyDzienISO={pierwszyDzienISO}
        ostatniDzienISO={ostatniDzienISO}
        srodekOknaISO={srodekOknaISO}
        prevOkno={prevOkno}
        nextOkno={nextOkno}
        dzisISO={dzisStr}
        selectedDate={selectedDate}
        eventMap={eventMap}
        onWybierzDzien={handleDayClick}
        grafikWszystkichDruzyn={grafikWszystkichDruzyn}
      />

      {/* Karta „DZISIAJ” tylko dla bieżącego okna: po przewinięciu siatki
          o tydzień dzisiejsze wydarzenia i tak nie są pobierane, a karta nad
          siatką przyszłego tygodnia myliłaby, czego dotyczy. */}
      {dzisWOknie && (
        <KartaDzisiaj
          dzisISO={dzisStr}
          wydarzenia={wydarzeniaDzis}
          pigulki={pigulki}
          grafikWszystkichDruzyn={grafikWszystkichDruzyn}
        />
      )}

      {/* Pasek ogłoszeń kadry — pod kartą „Dziś” (a gdy dziś nie ma zajęć, pod
          siatką tygodnia), nigdy nad powitaniem. */}
      {pasekOgloszen}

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
