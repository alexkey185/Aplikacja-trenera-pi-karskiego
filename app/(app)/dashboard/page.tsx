import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { NAGLOWEK_WARMUP_WEWNETRZNY, czyWartoscWarmup } from '@/lib/warmup';
import { obudzBazeWarmup } from '@/lib/warmup-baza';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { getDzisISO, addDays, toISO, isEventStartPassed, oknoSiedmiuDni, isValidISO, parseISO } from '@/lib/dates';
import { dniPulpituMobilnego } from '@/lib/dashboard-prezentacja';
import { getAuthUser } from '@/lib/auth';
import { daneProfilu } from '@/lib/profil';
import { DashboardClient } from './dashboardClient';
import { DashboardAndroid } from './mobile/DashboardAndroid';
import { DashboardIos } from './mobile/DashboardIos';
import { PageHeader } from '@/components/PageHeader';
import { OgloszeniaKadry } from '@/components/OgloszeniaKadry';
import { aktywneOgloszenia } from '@/lib/ogloszenia';
import { licznikiWyswietlen } from '@/lib/ogloszenia-odbiorcy';
import { TopBar } from '@/components/TopBar';
import { Zap } from 'lucide-react';
import { getDevice } from '@/lib/device';
import { NewEventFAB } from '@/components/NewEventFAB';
import { getWpisyFrekwencji, type WpisyWydarzen } from '@/lib/deklaracje-trener';
import { scalFrekwencje, type PodsumowanieFrekwencji } from '@/lib/deklaracje';
import { podzielTreningi, scalonyZakres, type ZakresyPulpitu } from '@/lib/pulpit-zapytania';
import type {
  AttendanceToCheck,
  MonthlyAttendanceEvent,
  TreningZObecnoscia,
} from '@/lib/dashboard-types';

export const dynamic = 'force-dynamic';

/** Jak daleko w przód pulpitu szuka „nadchodzących” (dni po ostatnim dniu widoku). */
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
  odwolany?: boolean | null;
  powod_odwolania?: string | null;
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
    odwolany: t.odwolany ?? false,
    powod_odwolania: t.powod_odwolania ?? null,
    druzyna_rocznik: druzynaRocznik,
    obecnosc: [],
  };
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ w?: string }>;
}) {
  // Warmup z crona (patrz `lib/warmup.ts`): jedno minimalne zapytanie budzi
  // bazę, a strona oddaje pusty szkielet tekstowy. Zero danych jakiegokolwiek
  // konta, zero ciasteczek sesji i zero `redirect()` — cron ma dostać 200.
  if (czyWartoscWarmup((await headers()).get(NAGLOWEK_WARMUP_WEWNETRZNY))) {
    await obudzBazeWarmup();
    return (
      <div data-warmup="ok" className="p-4 text-sm text-fg">
        ok
      </div>
    );
  }

  const params = await searchParams;
  const teraz = new Date();
  const dzisStr = getDzisISO();

  // Dwa widoki, dwa różne zakresy:
  //  • mobile zawsze ogląda okno „dziś + 4 dni” (5 dni kalendarzowych od dziś)
  //    — bez paska zmiany tygodnia i niezależnie od dnia tygodnia,
  //  • desktop ogląda 7-dniowe okno WYŚRODKOWANE na dniu (`oknoSiedmiuDni`),
  //    domyślnie na dzisiaj, więc „DZIŚ” stoi zawsze czwartym kafelkiem.
  //    `?w=` przesuwa środek okna o tydzień w tył/w przód (tylko desktop).
  let srodekOkna = dzisStr;
  if (params.w && isValidISO(params.w)) {
    srodekOkna = params.w;
  }

  const dniMobile = dniPulpituMobilnego(dzisStr);
  const odMobilnego = dniMobile[0];
  const doMobilnego = dniMobile[dniMobile.length - 1];

  const dniOkna = oknoSiedmiuDni(srodekOkna);
  const odOkna = dniOkna[0];
  const doOkna = dniOkna[dniOkna.length - 1];

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  // Platforma decyduje o zakresie zapytania i o wariancie widoku: desktop
  // pobiera dokładnie wyświetlane 7 dni, Android i iOS — okno „dziś + 4 dni”
  // i osobny komponent mobilny. `dzisStr` pochodzi z `getDzisISO()`
  // (Europe/Warsaw), więc RPC `BETWEEN` obejmuje pełny dzisiejszy dzień od
  // jego początku aż do końca czwartego dnia do przodu.
  const device = await getDevice();
  const widokMobilny = device !== 'desktop';
  const odWidoku = widokMobilny ? odMobilnego : odOkna;
  const doWidoku = widokMobilny ? doMobilnego : doOkna;

  const [activeDruzyna, druzyny, authUser] = await Promise.all([
    getActiveDruzyna(),
    getDruzyny(),
    // Imię do powitania („Cześć, Adam!”). To samo źródło metadanych, którego
    // używa formularz profilu w Ustawieniach; `getAuthUser()` weryfikuje JWT
    // lokalnie i jest cache'owane per request, więc nie dokłada round-tripu.
    getAuthUser(),
  ]);
  const imieTrenera = daneProfilu(authUser?.user_metadata).imie || null;
  const teamIds = druzyny.map((d) => d.id);

  const biezacyMiesiac = dzisStr.substring(0, 7);
  const startMiesiaca = `${biezacyMiesiac}-01`;
  const koniecMiesiaca = toISO(
    new Date(teraz.getFullYear(), teraz.getMonth() + 1, 0),
  );
  const startOknaPrzypomnien = toISO(
    addDays(new Date(dzisStr + 'T00:00:00'), -30),
  );
  // Okno „Nadchodzących” liczy się od dnia PO ostatnim dniu widoku, więc
  // desktowowe okno [dziś-3, dziś+3] nie gubi wydarzeń z końca zakresu.
  const koniecOknaNadchodzacych = toISO(
    addDays(parseISO(doWidoku), OKNO_NADCHODZACYCH_DNI),
  );

  // Wszystkie okna, których potrzebuje Pulpit. RPC `get_treningi_z_frekwencja`
  // przyjmuje JEDEN zakres dat, więc zamiast czterech wywołań (4 × 210–370 ms
  // w produkcji) bierzemy ich sumę i dzielimy wynik lokalnie
  // (`podzielTreningi`, testy w `lib/pulpit-zapytania.test.ts`).
  const zakresy: ZakresyPulpitu = {
    odWidoku,
    doWidoku,
    // Lista „do sprawdzenia” i statystyka miesiąca kończą się na końcu miesiąca,
    // a zaczynają 30 dni wstecz (patrz `startOknaPrzypomnien`).
    odPrzypomnien: startOknaPrzypomnien,
    doPrzypomnien: koniecMiesiaca,
    odMiesiaca: startMiesiaca,
    doMiesiaca: koniecMiesiaca,
    doNadchodzacych: koniecOknaNadchodzacych,
  };
  const zakresRpc = scalonyZakres(zakresy);

  // Ogłoszenia drużyn, w których użytkownik jest kadrą — panel `OgloszeniaKadry`.
  // Zależą WYŁĄCZNIE od listy drużyn (runda 1), więc jadą w tym samym
  // `Promise.all` co RPC. Wcześniej stały na końcu łańcucha (runda 4) i przez
  // to cały Pulpit czekał na ich wynik. Błąd tylko logujemy, bo ogłoszenia są
  // dodatkiem i nie mogą wywalić całego ekranu.
  const druzynyKadry = druzyny
    .filter((druzyna) => druzyna.rola === 'admin' || druzyna.rola === 'trener')
    .map((druzyna) => ({ id: druzyna.id, nazwa: druzyna.nazwa }));

  const zapytanieOgloszen =
    druzynyKadry.length > 0
      ? supabase
          .from('ogloszenia')
          .select('id, druzyna_id, autor_id, tresc, wygasa_at, created_at')
          .in(
            'druzyna_id',
            druzynyKadry.map((druzyna) => druzyna.id),
          )
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [], error: null });

  const [treningiRes, druzynyWydarzenRes, zawodnicyRes, ogloszeniaRes] = await Promise.all([
    // JEDNO wywołanie RPC na wszystkie okna Pulpitu (patrz `scalonyZakres`).
    supabase.rpc('get_treningi_z_frekwencja', {
      p_druzyna_ids: teamIds,
      p_od: zakresRpc.od,
      p_do: zakresRpc.do,
    }),
    // RPC nie zwraca `druzyna_id`, a widok mobilny podpisuje wydarzenie
    // rocznikiem drużyny, pigułka frekwencji liczy kadrę wydarzenia, a kafelek
    // miesiąca sumuje wyłącznie aktywną drużynę. Jedno lekkie zapytanie po
    // parę id → drużyna tym samym, scalonym zakresem załatwia wszystkie trzy
    // potrzeby.
    supabase
      .from('treningi')
      .select('id, druzyna_id')
      .gte('data', zakresRpc.od)
      .lte('data', zakresRpc.do),
    // Kadra per drużyna: jedno wąskie zapytanie (id + `druzyna_id`) zamiast
    // `count` na każdą drużynę. Zasila pigułkę „Kadra: N” w karcie powitania,
    // szary stan pigułki frekwencji („ilu jeszcze nie odpowiedziało”)
    // w „Nadchodzące”, a także liczniki wyświetleń ogłoszeń — dzięki temu
    // `zawodnicy` jest czytane DOKŁADNIE raz na żądanie (wcześniej drugi raz
    // pytał o tę samą tabelę `rodziceDruzyny()` w `licznikiWyswietlen`).
    supabase.from('zawodnicy').select('id, druzyna_id').in('druzyna_id', teamIds),
    zapytanieOgloszen,
  ]);

  // Rocznik drużyny per wydarzenie: RPC zwraca tylko nazwę i kolor, więc
  // mapujemy id treningu → drużyna_id → rocznik.
  const rocznikDruzyny = new Map<string, number | null>(
    druzyny.map((druzyna) => [druzyna.id, druzyna.rocznik]),
  );
  // To samo mapowanie bez rocznika — potrzebne, żeby policzyć kadrę wydarzenia
  // (pigułka deklaracji pokazuje, ilu zawodników jeszcze nie odpowiedziało)
  // oraz oddzielić miesiąc aktywnej drużyny od pozostałych drużyn trenera.
  const druzynaWydarzenia = new Map<number, string | null>(
    (druzynyWydarzenRes.data ?? []).map((wiersz) => [wiersz.id, wiersz.druzyna_id ?? null]),
  );
  const rocznikWydarzenia = new Map<number, number | null>(
    (druzynyWydarzenRes.data ?? []).map((wiersz) => [
      wiersz.id,
      wiersz.druzyna_id ? (rocznikDruzyny.get(wiersz.druzyna_id) ?? null) : null,
    ]),
  );

  const podzial = podzielTreningi(
    (treningiRes.data ?? []) as TreningRow[],
    zakresy,
    druzynaId,
    druzynaWydarzenia,
  );
  const tydzien = podzial.naTydzien;
  const nadchodzace = podzial.nadchodzace
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, 5);
  const treningiWOkresie = podzial.wOkresie as MonthlyAttendanceEvent[];
  const wpisyFrekwencji = podzial.naMiesiac;

  // Wielkość kadry per drużyna — z jednego zapytania o `id` i `druzyna_id`.
  // Lista id (nie tylko licznik) jest potrzebna, żeby policzyć szary stan
  // pigułki: „bez odpowiedzi” to zawodnik, który nie ma ani deklaracji, ani
  // wpisu trenera. PostgREST zwraca maksymalnie ~1000 wierszy, a klub w tej
  // skali mieści się w limicie z zapasem; przy przekroczeniu licznik byłby
  // tylko zaniżony (nigdy ujemny — szary stan to różnica zbiorów).
  const kadraDruzyny = new Map<string, number>();
  const zawodnicyDruzyny = new Map<string, number[]>();
  for (const wiersz of (zawodnicyRes.data ?? []) as {
    id: number;
    druzyna_id: string | null;
  }[]) {
    if (!wiersz.druzyna_id) continue;
    kadraDruzyny.set(wiersz.druzyna_id, (kadraDruzyny.get(wiersz.druzyna_id) ?? 0) + 1);
    const kadra = zawodnicyDruzyny.get(wiersz.druzyna_id);
    if (kadra) kadra.push(wiersz.id);
    else zawodnicyDruzyny.set(wiersz.druzyna_id, [wiersz.id]);
  }

  const eventMap: Record<string, TreningZObecnoscia[]> = {};
  [...tydzien, ...nadchodzace].forEach((t) => {
    if (!eventMap[t.data]) eventMap[t.data] = [];
    eventMap[t.data].push(doWydarzenia(t, rocznikWydarzenia.get(t.id) ?? null));
  });

  // Ogłoszenia kadry: mapowanie wierszy z rundy 2 i liczniki wyświetleń.
  // Liczniki pytają jeszcze o opiekunów (`zawodnik_opiekunowie`, z listy id
  // zawodników policzonej wyżej — bez drugiego zapytania do `zawodnicy`)
  // i `panel_odczyty`, więc jadą RÓWNOLEGLE z frekwencją wydarzeń. Wcześniej
  // stały za nią, dokładając dwie rundy do bazy przed pierwszym pikselem.
  const { data: ogloszeniaWiersze, error: ogloszeniaError } = ogloszeniaRes;
  if (ogloszeniaError) {
    console.error('[dashboard] ogłoszenia:', ogloszeniaError.message);
  }
  const ogloszeniaKadry = (ogloszeniaWiersze ?? []).map((wiersz) => ({
    id: wiersz.id,
    druzynaId: wiersz.druzyna_id,
    druzynaNazwa:
      druzynyKadry.find((druzyna) => druzyna.id === wiersz.druzyna_id)?.nazwa ?? 'Drużyna',
    tresc: wiersz.tresc,
    wygasaAt: wiersz.wygasa_at,
    createdAt: wiersz.created_at,
    autorId: wiersz.autor_id,
  }));
  // Liczniki „Wyświetlone: X / Y rodziców” liczymy tylko dla aktywnych
  // ogłoszeń i tylko wtedy, gdy jakieś są — przy zerze `licznikiWyswietlen`
  // nie wykonuje żadnego zapytania.
  const aktywneKadry = aktywneOgloszenia(ogloszeniaKadry, ogloszeniaKadry.length);

  // Pigułka frekwencji przy każdym wydarzeniu obu list: odpowiedzi rodziców
  // (`deklaracje_obecnosci`) i wpisy trenera (`obecnosc`) scalone per zawodnik.
  // Wpis trenera wygrywa z deklaracją — dziecko zgłoszone jako nieobecne,
  // a potem odhaczone na treningu, liczy się raz i na zielono. Dlatego nie
  // bierzemy już liczników z RPC (`obecni`/`nieobecni` to dwa niezależne
  // zbiory, nie da się ich scalić per zawodnik): mapa `stats` została
  // zastąpiona jednym źródłem prawdy dla wszystkich wierszy list.
  // Frekwencja to dodatek — jej brak nie może wywalić pulpitu.
  const idsPigulek = Array.from(new Set([...tydzien, ...nadchodzace].map((t) => t.id)));
  const pusteWpisy: WpisyWydarzen = { deklaracje: {}, obecnosci: {} };
  const [wpisyWydarzen, wyswietlenia] = await Promise.all([
    getWpisyFrekwencji(idsPigulek).catch((err) => {
      console.error('[Dashboard] nie udało się pobrać frekwencji wydarzeń:', err);
      return pusteWpisy;
    }),
    // `zawodnicyDruzyny` (runda 2) wystarcza za listę id — dzięki temu
    // `zawodnicy` nie jest odpytywane drugi raz przez `rodziceDruzyny()`.
    licznikiWyswietlen(aktywneKadry, zawodnicyDruzyny),
  ]);

  // Termin wydarzenia decyduje, czy liczyć deklaracje rodziców: po rozpoczęciu
  // zajęć deklaracja nie jest dowodem obecności, więc zostaje sam wpis trenera.
  const terminWydarzenia = new Map<number, { data: string; godzina: string }>();
  for (const t of [...tydzien, ...nadchodzace]) {
    terminWydarzenia.set(t.id, { data: t.data, godzina: t.godzina });
  }

  const pigulki: Record<number, PodsumowanieFrekwencji> = {};
  for (const id of idsPigulek) {
    const idDruzyny = druzynaWydarzenia.get(id) ?? null;
    const termin = terminWydarzenia.get(id);
    // Kadra jest znana tylko dla wydarzeń własnych drużyn trenera — bez niej
    // szary stan wynosi 0 (brak danych nie udaje „nikt nie odpowiedział”).
    pigulki[id] = scalFrekwencje({
      kadra: idDruzyny ? (zawodnicyDruzyny.get(idDruzyny) ?? []) : [],
      deklaracje: wpisyWydarzen.deklaracje[id] ?? [],
      obecnosci: wpisyWydarzen.obecnosci[id] ?? [],
      liczycDeklaracje: termin
        ? !isEventStartPassed(termin.data, termin.godzina, teraz)
        : true,
    });
  }

  let miesObecni = 0;
  let miesTotal = 0;
  for (const wpis of wpisyFrekwencji) {
    // Odwołane zajęcia się nie odbyły — `podzielTreningi` już je odsiewa
    // z `naMiesiac` (RPC `get_treningi_z_frekwencja` zwraca `odwolany`, więc nie
    // trzeba po to osobnego zapytania). Wcześniejsze wywołanie RPC pobierało
    // tylko `data, obecni, nieobecni` i miesiąc sumował także odwołane.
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
    // Odwołane zajęcia nie mają czego uzupełniać — inaczej trener dostawałby
    // na pulpicie listę „do sprawdzenia” złożoną z zajęć, które się nie odbyły.
    if (t.odwolany) continue;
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

  // Lista mobilna to zawsze okno „dziś + 4 dni” (`dniMobile`), a desktop
  // dostaje gotowe 7-dniowe okno wyśrodkowane na `srodekOkna` (domyślnie
  // dzisiejszym dniu).

  // Nazwa i kolor aktywnej drużyny — powitanie oraz karta frekwencji na
  // desktopie podpisują się nimi, żeby było widać, czyje statystyki trener
  // właśnie widzi.
  //
  // Herb w nagłówku mobilnym pochodzi z tego samego `logo_url` (bucket
  // `club-logos`), który trener wgrywa na ekranie edycji drużyny. Najpierw
  // aktywna drużyna, potem pierwsza drużyna trenera z wgranym logo — dopiero
  // gdy żadna nie ma pliku, `PodsumowanieDniaMobile` rysuje monogram/tarczę `T.`.
  const logoPulpitu =
    activeDruzyna?.logo_url ||
    druzyny.find((druzyna) => Boolean(druzyna.logo_url))?.logo_url ||
    null;

  const druzynaPulpitu = activeDruzyna
    ? {
        nazwa: activeDruzyna.nazwa,
        kolor: activeDruzyna.kolor,
        logoUrl: logoPulpitu,
      }
    : null;

  // Jeden element dla obu układów — ten sam komponent rysuje pasek na telefonie
  // i na desktopie, tylko w innym miejscu hierarchii (patrz `TydzienMobile`
  // i `DashboardClient`). Przy zerze aktywnych ogłoszeń zwraca `null`, więc nie
  // zostaje po nim żadne puste pudełko ani odstęp.
  const pasekOgloszen = (
    <OgloszeniaKadry
      druzyny={druzynyKadry}
      ogloszenia={ogloszeniaKadry}
      wyswietlenia={wyswietlenia}
    />
  );

  return (
    <div className="w-full max-w-screen-2xl">
      {/* Na telefonie (< md) górny pasek z logo i selektorem drużyny znika:
          mobilny Pulpit pokazuje grafik wszystkich drużyn, a herb stoi już
          obok powitania w `PodsumowanieDniaMobile`. Na podstronach drużyny
          oraz od `md` nagłówek z `TopBar` zostaje bez zmian. */}
      <header className="mb-4 hidden flex-shrink-0 sm:mb-6 md:block">
        <PageHeader
          title="Pulpit"
          icon={Zap}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={<TopBar druzyny={druzyny} activeId={druzynaId} />}
        />
      </header>

      {/* Pasek ogłoszeń kadry — jeden zwarty wiersz o stałej wysokości.
          NIE stoi nad powitaniem: powitanie i karta „Dziś” mają być zawsze na
          samej górze widoku, niezależnie od tego, czy są aktywne ogłoszenia.
          Wiersz jedzie jako slot do widoku (mobile: pod kartę „Dziś”, desktop:
          pod sekcję „Dziś”), bo tam jest jego miejsce w hierarchii. */}
      {widokMobilny ? (
        device === 'ios' ? (
          <DashboardIos
            dniISO={dniMobile}
            dzisISO={dzisStr}
            eventMap={eventMap}
            attendanceToCheck={attendanceToCheck}
            pigulki={pigulki}
            druzyna={druzynaPulpitu}
            imieTrenera={imieTrenera}
            pasekOgloszen={pasekOgloszen}
          />
        ) : (
          <DashboardAndroid
            dniISO={dniMobile}
            dzisISO={dzisStr}
            eventMap={eventMap}
            attendanceToCheck={attendanceToCheck}
            pigulki={pigulki}
            druzyna={druzynaPulpitu}
            imieTrenera={imieTrenera}
            pasekOgloszen={pasekOgloszen}
          />
        )
      ) : (
        <>
          <DashboardClient
            dniISO={dniOkna}
            pierwszyDzienISO={odOkna}
            ostatniDzienISO={doOkna}
            srodekOknaISO={srodekOkna}
            prevOkno={toISO(addDays(parseISO(srodekOkna), -7))}
            nextOkno={toISO(addDays(parseISO(srodekOkna), 7))}
            eventMap={eventMap}
            frekwencjaMiesiaca={{ obecni: miesObecni, total: miesTotal }}
            attendanceToCheck={attendanceToCheck}
            pigulki={pigulki}
            druzyna={druzynaPulpitu}
            liczbaZawodnikow={liczbaZawodnikow}
            imieTrenera={imieTrenera}
            grafikWszystkichDruzyn={druzyny.length > 1}
            pasekOgloszen={pasekOgloszen}
          />
          <NewEventFAB desktopOnly />
        </>
      )}
    </div>
  );
}