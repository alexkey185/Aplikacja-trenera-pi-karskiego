import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import {
  getDzisISO,
  getMonday,
  addDays,
  toISO,
  isEventStartPassed,
} from '@/lib/dates';
import { DashboardClient } from './dashboardClient';
import { DashboardMobile } from './DashboardMobile';
import { PageHeader } from '@/components/PageHeader';
import { TopBar } from '@/components/TopBar';
import { Zap } from 'lucide-react';
import { getDevice } from '@/lib/device';
import { NewEventFAB } from '@/components/NewEventFAB';
import { getPodsumowaniaDeklaracji } from '@/lib/deklaracje-trener';
import { policzBezOdpowiedzi, type PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type {
  AttendanceToCheck,
  MonthlyAttendanceEvent,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';

export const dynamic = 'force-dynamic';

/** Jak daleko w przód pulpitu szuka „nadchodzących” wydarzeń (dni po niedzieli). */
const OKNO_NADCHODZACYCH_DNI = 120;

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
  druzyna_kolor?: string | null;
  obecni?: number | null;
  nieobecni?: number | null;
};

function doWydarzenia(t: TreningRow, druzynaRocznik: number | null): TreningZObecnoscia {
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
    druzyna_kolor: t.druzyna_kolor ?? null,
    druzyna_rocznik: druzynaRocznik,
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
  const koniecOknaNadchodzacych = toISO(addDays(niedziela, OKNO_NADCHODZACYCH_DNI));

  const [tydzienRes, nadchodzaceRes, miesiacRes, frekwencjaRes, druzynyWydarzenRes, zawodnicyRes] =
    await Promise.all([
      supabase.rpc('get_treningi_z_frekwencja', {
        p_druzyna_ids: teamIds,
        p_od: odTygodnia,
        p_do: doTygodnia,
      }),
      // „Nadchodzące” po bieżącym tygodniu również przez RPC: tylko on dokłada
      // `druzyna_nazwa` i `druzyna_kolor`, a kolor decyduje o oznaczeniu karty.
      supabase
        .rpc('get_treningi_z_frekwencja', {
          p_druzyna_ids: teamIds,
          p_od: toISO(addDays(niedziela, 1)),
          p_do: koniecOknaNadchodzacych,
        })
        .select(
          'id, data, godzina, typ, przeciwnik, miejsce, notatki, cykl_id, is_home, wynik_gospodarzy, wynik_gosci, druzyna_nazwa, druzyna_kolor, obecni, nieobecni',
        ),
      supabase.rpc('get_treningi_z_frekwencja', {
        p_druzyna_ids: teamIds,
        p_od: startOknaPrzypomnien,
        p_do: koniecMiesiaca,
      }).select('id,data,godzina,typ,przeciwnik,druzyna_nazwa,obecni,nieobecni'),
      // Frekwencja miesiąca liczy się zawsze z aktywnej drużyny: przełączenie
      // drużyny w selektorze ma zmienić statystyki, a nie tylko nazwę w nagłówku.
      supabase
        .rpc('get_treningi_z_frekwencja', {
          p_druzyna_ids: [druzynaId],
          p_od: startMiesiaca,
          p_do: koniecMiesiaca,
        })
        .select('data, obecni, nieobecni'),
      // RPC nie zwraca `druzyna_id`, a widok mobilny podpisuje wydarzenie
      // rocznikiem drużyny. Jedno lekkie zapytanie po parę id → drużyna
      // wystarcza, żeby dokleić rocznik do wydarzeń z obu okien.
      supabase
        .from('treningi')
        .select('id, druzyna_id')
        .gte('data', odTygodnia)
        .lte('data', koniecOknaNadchodzacych),
      // Kadra per drużyna: jedno wąskie zapytanie (sama kolumna `druzyna_id`)
      // zamiast `count` na każdą drużynę. Zasila pigułkę „Kadra: N” w karcie
      // powitania i szary stan pigułki deklaracji („ilu jeszcze nie
      // odpowiedziało”) w „Nadchodzące”, gdzie wydarzenia pochodzą z kilku
      // drużyn trenera.
      supabase.from('zawodnicy').select('druzyna_id').in('druzyna_id', teamIds),
    ]);

  const tydzien = (tydzienRes.data ?? []) as TreningRow[];
  const nadchodzace = ((nadchodzaceRes.data ?? []) as TreningRow[])
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, 5);
  const treningiWOkresie = (miesiacRes.data ?? []) as MonthlyAttendanceEvent[];
  const wpisyFrekwencji = (frekwencjaRes.data ?? []) as {
    data: string | null;
    obecni: number | null;
    nieobecni: number | null;
  }[];

  // Rocznik drużyny per wydarzenie: RPC zwraca tylko nazwę i kolor, więc
  // mapujemy id treningu → drużyna_id → rocznik.
  const rocznikDruzyny = new Map<string, number | null>(
    druzyny.map((druzyna) => [druzyna.id, druzyna.rocznik]),
  );
  // To samo mapowanie bez rocznika — potrzebne, żeby policzyć kadrę wydarzenia
  // (pigułka deklaracji pokazuje, ilu zawodników jeszcze nie odpowiedziało).
  const druzynaWydarzenia = new Map<number, string | null>(
    (druzynyWydarzenRes.data ?? []).map((wiersz) => [wiersz.id, wiersz.druzyna_id ?? null]),
  );
  const rocznikWydarzenia = new Map<number, number | null>(
    (druzynyWydarzenRes.data ?? []).map((wiersz) => [
      wiersz.id,
      wiersz.druzyna_id ? (rocznikDruzyny.get(wiersz.druzyna_id) ?? null) : null,
    ]),
  );

  // Wielkość kadry per drużyna — z jednego zapytania o same `druzyna_id`.
  // PostgREST zwraca maksymalnie ~1000 wierszy, a klub w tej skali mieści się
  // w limicie z zapasem; przy przekroczeniu licznik „bez odpowiedzi” byłby
  // tylko zaniżony (nigdy ujemny — `policzBezOdpowiedzi` przycina do zera).
  const kadraDruzyny = new Map<string, number>();
  for (const wiersz of (zawodnicyRes.data ?? []) as { druzyna_id: string | null }[]) {
    if (!wiersz.druzyna_id) continue;
    kadraDruzyny.set(wiersz.druzyna_id, (kadraDruzyny.get(wiersz.druzyna_id) ?? 0) + 1);
  }

  const eventMap: Record<string, TreningZObecnoscia[]> = {};
  [...tydzien, ...nadchodzace].forEach((t) => {
    if (!eventMap[t.data]) eventMap[t.data] = [];
    eventMap[t.data].push(doWydarzenia(t, rocznikWydarzenia.get(t.id) ?? null));
  });

  const stats: Record<string, { obecni: number; nieobecni: number }> = {};
  // Liczniki pokazują się przy każdym wierszu listy wydarzeń — także w
  // „Nadchodzące”, czyli poza bieżącym tygodniem. Wcześniej mapa powstawała
  // tylko z `tydzien`, więc przyszłe wydarzenia nie miały plakietek wcale.
  [...tydzien, ...nadchodzace].forEach((t) => {
    stats[String(t.id)] = { obecni: t.obecni ?? 0, nieobecni: t.nieobecni ?? 0 };
  });

  // Liczniki deklaracji rodziców dla karty „Dzisiaj” (tylko dzisiejsze wydarzenia).
  // Deklaracje to dodatek — ich brak nie może wywalić pulpitu.
  const idsDeklaracji = Array.from(
    new Set([...tydzien, ...nadchodzace].map((trening) => trening.id)),
  );
  const deklaracje: Record<number, PodsumowanieDeklaracji> = await getPodsumowaniaDeklaracji(
    idsDeklaracji,
  ).catch((err) => {
    console.error('[Dashboard] nie udało się pobrać deklaracji obecności:', err);
    const puste: Record<number, PodsumowanieDeklaracji> = {};
    for (const id of idsDeklaracji) puste[id] = { obecni: 0, nieobecni: 0 };
    return puste;
  });

  // Trzeci, szary stan pigułki deklaracji: ilu zawodników drużyny wydarzenia
  // jeszcze nie odpowiedziało. Doklejamy go tutaj, bo tylko ten plik zna kadrę
  // każdej drużyny — „Nadchodzące” pokazują wydarzenia kilku drużyn trenera.
  const deklaracjeZKadra: Record<number, PodsumowanieDeklaracji> = {};
  for (const id of idsDeklaracji) {
    const idDruzyny = druzynaWydarzenia.get(id) ?? null;
    deklaracjeZKadra[id] = {
      ...deklaracje[id],
      bezOdpowiedzi: policzBezOdpowiedzi(
        deklaracje[id],
        idDruzyny ? (kadraDruzyny.get(idDruzyny) ?? 0) : 0,
      ),
    };
  }

  let miesObecni = 0;
  let miesTotal = 0;
  for (const wpis of wpisyFrekwencji) {
    // Tylko treningi, które się odbyły — przyszłe wpisy (np. stara ścieżka
    // „zgłoszenie → decyzja” zapisywała je przed zajęciami) zaniżały frekwencję.
    if (wpis.data && wpis.data > dzisStr) continue;

    const obecni = Number(wpis.obecni ?? 0);
    const nieobecni = Number(wpis.nieobecni ?? 0);
    miesObecni += obecni;
    miesTotal += obecni + nieobecni;
  }

  // Kadra aktywnej drużyny: `null`, gdy zapytanie padnie — karta powitania po
  // prostu nie pokaże pigułki, zamiast wywalać cały pulpit.
  if (zawodnicyRes.error) {
    console.error('[Dashboard] nie udało się policzyć kadry:', zawodnicyRes.error);
  }
  const liczbaZawodnikow = zawodnicyRes.error ? null : (kadraDruzyny.get(druzynaId) ?? 0);

  const attendanceToCheck: AttendanceToCheck[] = [];
  for (const t of treningiWOkresie) {
    const obecni = Number(t.obecni ?? 0);
    const nieobecni = Number(t.nieobecni ?? 0);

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

  // Nazwa i kolor aktywnej drużyny — powitanie i karta frekwencji podpisują się
  // nimi, żeby było widać, czyje statystyki trener właśnie widzi.
  const druzynaPulpitu = activeDruzyna
    ? { nazwa: activeDruzyna.nazwa, kolor: activeDruzyna.kolor }
    : null;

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

      {device === 'mobile' ? (
        <DashboardMobile
          dniISO={dni}
          poniedzialekISO={odTygodnia}
          niedzielaISO={doTygodnia}
          prevWeek={toISO(addDays(poniedzialek, -7))}
          nextWeek={toISO(addDays(poniedzialek, 7))}
          jestWTygodniu={jestWTygodniu}
          dzisISO={dzisStr}
          eventMap={eventMap}
          stats={stats}
          frekwencjaMiesiaca={{ obecni: miesObecni, total: miesTotal }}
          attendanceToCheck={attendanceToCheck}
          deklaracje={deklaracjeZKadra}
          druzyna={druzynaPulpitu}
          grafikWszystkichDruzyn={druzyny.length > 1}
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
            attendanceToCheck={attendanceToCheck}
            deklaracje={deklaracjeZKadra}
            druzyna={druzynaPulpitu}
            liczbaZawodnikow={liczbaZawodnikow}
            grafikWszystkichDruzyn={druzyny.length > 1}
          />
          <NewEventFAB desktopOnly />
        </>
      )}
    </div>
  );
}