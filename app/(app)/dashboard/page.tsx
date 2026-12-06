import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import {
  getDzisISO,
  getMonday,
  addDays,
  toISO,
  TIMEZONE,
  isEventStartPassed,
} from '@/lib/dates';
import { DashboardClient } from './dashboardClient';
import { DashboardMobile } from './DashboardMobile';
import { PageHeader } from '@/components/PageHeader';
import { TopBar } from '@/components/TopBar';
import { Zap } from 'lucide-react';
import { getDevice } from '@/lib/device';
import { NewEventFAB } from '@/components/NewEventFAB';
import { ZgloszeniaNieobecnosci } from '@/components/ZgloszeniaNieobecnosci';
import { getOstatnieDecyzje, getZgloszeniaDoDecyzji } from '@/lib/nieobecnosci-trener';
import type {
  AttendanceToCheck,
  MonthlyAttendanceEvent,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';

export const dynamic = 'force-dynamic';

/** Wiersz z tabeli `treningi` albo z RPC `get_treningi_z_frekwencja`.
 *  Pola opcjonalne, bo każde zapytanie pobiera inny zestaw kolumn. */
type TreningRow = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce?: string | null;
  notatki?: string | null;
  cykl_id?: string | null;
  is_home?: boolean | null;
  wynik_gospodarzy?: number | null;
  wynik_gosci?: number | null;
  druzyna_nazwa?: string | null;
  obecni?: number | null;
  nieobecni?: number | null;
};

function doWydarzenia(t: TreningRow): TreningZObecnoscia {
  return {
    id: t.id,
    data: t.data,
    godzina: t.godzina,
    typ: t.typ,
    przeciwnik: t.przeciwnik,
    miejsce: t.miejsce ?? null,
    notatki: t.notatki ?? null,
    cykl_id: t.cykl_id ?? null,
    is_home: t.is_home ?? null,
    wynik_gospodarzy: t.wynik_gospodarzy ?? null,
    wynik_gosci: t.wynik_gosci ?? null,
    druzyna_nazwa: t.druzyna_nazwa ?? null,
    obecnosc: [],
  };
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  const params = await searchParams;
  const teraz = new Date();
  const dzisStr = getDzisISO();
  const godzinaTeraz = new Intl.DateTimeFormat('pl-PL', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(teraz);

  let poniedzialek = getMonday(teraz);
  if (params.w) {
    const parsed = new Date(params.w + 'T00:00:00');
    if (!isNaN(parsed.getTime())) poniedzialek = getMonday(parsed);
  }

  const niedziela = addDays(poniedzialek, 6);
  const odTygodnia = toISO(poniedzialek);
  const doTygodnia = toISO(niedziela);

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const [activeDruzyna, druzyny, device] = await Promise.all([
    getActiveDruzyna(),
    getDruzyny(),
    getDevice(),
  ]);
  const teamIds = druzyny.map((d) => d.id);

  const biezacyMiesiac = dzisStr.substring(0, 7);
  const startMiesiaca = `${biezacyMiesiac}-01`;
  const koniecMiesiaca = toISO(
    new Date(teraz.getFullYear(), teraz.getMonth() + 1, 0),
  );
  const startOknaPrzypomnien = toISO(
    addDays(new Date(dzisStr + 'T00:00:00'), -30),
  );

  const [tydzienRes, nadchodzaceRes, miesiacRes, zgloszeniaNieobecnosci, ostatnieDecyzje] =
    await Promise.all([
    supabase.rpc('get_treningi_z_frekwencja', {
      p_druzyna_ids: teamIds,
      p_od: odTygodnia,
      p_do: doTygodnia,
    }),
    supabase
      .from('treningi')
      .select(
        'id, data, godzina, typ, przeciwnik, miejsce, notatki, cykl_id, is_home, wynik_gospodarzy, wynik_gosci',
      )
      .in('druzyna_id', teamIds)
      .gt('data', doTygodnia)
      .order('data', { ascending: true })
      .order('godzina', { ascending: true })
      .limit(5),
    supabase.rpc('get_treningi_z_frekwencja', {
      p_druzyna_ids: teamIds,
      p_od: startOknaPrzypomnien,
      p_do: koniecMiesiaca,
    }).select('id,data,godzina,typ,przeciwnik,druzyna_nazwa,obecni,nieobecni'),
    // Nieobecności to dodatek — brak tabeli/polityk nie może wywalić pulpitu.
    getZgloszeniaDoDecyzji(druzynaId).catch((err) => {
      console.error('[Dashboard] nie udało się pobrać zgłoszeń nieobecności:', err);
      return [];
    }),
    getOstatnieDecyzje(druzynaId).catch((err) => {
      console.error('[Dashboard] nie udało się pobrać rozpatrzonych zgłoszeń:', err);
      return [];
    }),
  ]);

  const tydzien = (tydzienRes.data ?? []) as TreningRow[];
  const nadchodzace = (nadchodzaceRes.data ?? []) as TreningRow[];
  const treningiWOkresie = (miesiacRes.data ?? []) as MonthlyAttendanceEvent[];

  const eventMap: Record<string, TreningZObecnoscia[]> = {};
  [...tydzien, ...nadchodzace].forEach((t) => {
    if (!eventMap[t.data]) eventMap[t.data] = [];
    eventMap[t.data].push(doWydarzenia(t));
  });

  const stats: Record<string, { obecni: number; nieobecni: number }> = {};
  tydzien.forEach((t) => {
    stats[String(t.id)] = { obecni: t.obecni ?? 0, nieobecni: t.nieobecni ?? 0 };
  });

  let miesObecni = 0;
  let miesTotal = 0;
  const attendanceToCheck: AttendanceToCheck[] = [];
  for (const t of treningiWOkresie) {
    const obecni = Number(t.obecni ?? 0);
    const nieobecni = Number(t.nieobecni ?? 0);

    if (t.data >= startMiesiaca && t.data <= koniecMiesiaca) {
      miesObecni += obecni;
      miesTotal += obecni + nieobecni;
    }

    if (obecni + nieobecni === 0 && isEventStartPassed(t.data, t.godzina, teraz)) {
      attendanceToCheck.push({
        id: t.id,
        data: t.data,
        godzina: t.godzina,
        typ: t.typ,
        przeciwnik: t.przeciwnik,
        druzyna_nazwa: t.druzyna_nazwa,
      });
    }
  }
  attendanceToCheck.sort(
    (a, b) =>
      a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina),
  );

  const dni = Array.from({ length: 7 }, (_, i) =>
    toISO(addDays(poniedzialek, i)),
  );
  const jestWTygodniu = dzisStr >= odTygodnia && dzisStr <= doTygodnia;

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-6 flex-shrink-0">
        <PageHeader
          title="Pulpit"
          icon={Zap}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={<TopBar druzyny={druzyny} activeId={druzynaId} />}
        />
      </header>

      <ZgloszeniaNieobecnosci zgloszenia={zgloszeniaNieobecnosci} pokazWydarzenie />

      {/* Trener musi mieć gdzie wrócić do własnej decyzji — zgłoszenia
          wielodniowe nie mają strony wydarzenia, więc to jedyne miejsce. */}
      <ZgloszeniaNieobecnosci
        zgloszenia={ostatnieDecyzje}
        pokazWydarzenie
        tytul="Ostatnio rozpatrzone"
      />

      {device === 'mobile' ? (
        <DashboardMobile
          dniISO={dni}
          poniedzialekISO={odTygodnia}
          niedzielaISO={doTygodnia}
          prevWeek={toISO(addDays(poniedzialek, -7))}
          nextWeek={toISO(addDays(poniedzialek, 7))}
          jestWTygodniu={jestWTygodniu}
          dzisISO={dzisStr}
          godzinaTeraz={godzinaTeraz}
          eventMap={eventMap}
          frekwencjaMiesiaca={{ obecni: miesObecni, total: miesTotal }}
          attendanceToCheck={attendanceToCheck}
        />
      ) : (
        <>
          <DashboardClient
            initialDni={dni}
            poniedzialekISO={odTygodnia}
            niedzielaISO={doTygodnia}
            prevWeek={toISO(addDays(poniedzialek, -7))}
            nextWeek={toISO(addDays(poniedzialek, 7))}
            jestWTygodniu={jestWTygodniu}
            eventMap={eventMap}
            stats={stats}
            frekwencjaMiesiaca={{ obecni: miesObecni, total: miesTotal }}
            godzinaTeraz={godzinaTeraz}
            attendanceToCheck={attendanceToCheck}
          />
          <NewEventFAB desktopOnly />
        </>
      )}
    </div>
  );
}