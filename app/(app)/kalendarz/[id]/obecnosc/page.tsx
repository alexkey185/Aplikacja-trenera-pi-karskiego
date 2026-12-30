import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId } from '@/lib/druzyny';
import { powrotZObecnosci } from '@/lib/obecnosc-powrot';
import { jestStatusemDeklaracji, type ZapisZrodla } from '@/lib/deklaracje';
import { getDeklaracjeWydarzenia, getWpisyObecnosciWydarzenia } from '@/lib/deklaracje-trener';
import { formatDzienMiesiacPL } from '@/lib/dates';
import { formatTypWydarzenia } from '@/lib/dashboard-prezentacja';
import { ObecnoscForm, type DeklaracjaZawodnika } from './ObecnoscForm';
import { ArrowLeft, Users, Calendar as CalendarIcon, Clock, MapPin, Pencil, Trophy, Activity } from 'lucide-react';

export default async function Obecnosc({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ powrot?: string | string[] }>;
}) {
  const [{ id }, { powrot }] = await Promise.all([params, searchParams]);
  const idNum = parseInt(id, 10);
  if (isNaN(idNum)) notFound();

  // Dokąd wraca strzałka: pulpit → pulpit, kalendarz → kalendarz (mapowanie
  // i domyślna wartość siedzą w `lib/obecnosc-powrot.ts`). Wcześniej było
  // tu na sztywno `/kalendarz`, więc trener wchodzący z pulpitu gubił miejsce.
  const gdzieWrocic = powrotZObecnosci(powrot);

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) redirect('/druzyny/nowa');

  // Wydarzenie pobieramy BEZ filtra aktywnej drużyny: trener bywa trenerem
  // kilku roczników, a pulpit i kalendarz pokazują wydarzenia wszystkich jego
  // drużyn. Zakres dostępu pilnuje RLS (`team_role_is_member`), więc filtr
  // `druzyna_id = aktywna` tylko blokował wejście w trening innego rocznika.
  const { data: trening, error: errT } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, przeciwnik, miejsce, druzyna_id')
    .eq('id', idNum)
    .single();

  if (errT || !trening) notFound();

  // Na liście obecności widać ZAWSZE ostatni zapis — obojętnie, kto go zrobił.
  // Rodzic zgłasza tylko „obecny” albo „nieobecny”, więc to zgłoszenie wchodzi
  // jako status (trener nie musi odhaczać drugi raz tego samego zawodnika),
  // ale przegrywa, gdy trener zapisał później. I odwrotnie: gdy rodzic poprawi
  // zgłoszenie PO tapnięciu trenera (może to robić do godziny rozpoczęcia
  // zajęć), na liście widać jego status. Kolejność ustala `ostatniZapis`
  // z czasów `obecnosc.updated_at` i `deklaracje_obecnosci.updated_at`.
  // Wiersz nie mówi, kto zapisał — trener i tak zawsze może to skorygować
  // tapnięciem, a plakietki tylko zaśmiecały listę. Zostaje natomiast POWÓD
  // zgłoszenia rodzica (`Nieobecny · Choroba`): bez niego trener nie wiedział,
  // czy dziecko jest chore, czy wyjechało.
  //
  // Drużyna wydarzenia bywa inna niż aktywna (trener prowadzi kilka roczników),
  // dlatego pokazujemy ją w nagłówku — bez tego nie wiadomo, kogo się odhacza.
  const [{ data: zawodnicy }, { data: druzynaWydarzenia }, wpisyObecnosci, wpisyDeklaracji] =
    await Promise.all([
      supabase.from('zawodnicy').select('id, imie, nazwisko, numer, pozycja').eq('druzyna_id', trening.druzyna_id).order('nazwisko', { ascending: true }),
      supabase.from('druzyny').select('nazwa, rocznik').eq('id', trening.druzyna_id).maybeSingle(),
      getWpisyObecnosciWydarzenia(idNum),
      getDeklaracjeWydarzenia(idNum),
    ]);

  // Wpisy trenera trzymamy z czasem zapisu, a nie jako sam status — bez czasu
  // nie da się stwierdzić, czy deklaracja rodzica jest nowsza.
  const wpisyTrenera: Record<number, ZapisZrodla> = {};
  wpisyObecnosci.forEach((w) => {
    wpisyTrenera[w.zawodnik_id] = { status: w.status, zapisano: w.zapisano };
  });

  const deklaracjeWgZawodnika: Record<number, DeklaracjaZawodnika> = {};
  wpisyDeklaracji.forEach((d) => {
    // Stary cache albo ręczny wpis w bazie nie może wysadzić listy.
    if (!jestStatusemDeklaracji(d.status)) return;
    deklaracjeWgZawodnika[d.zawodnik_id] = {
      status: d.status,
      // Powód jedzie razem ze zgłoszeniem: przy nieobecności wiersz pokazuje
      // `Nieobecny · Choroba`, żeby trener wiedział, dlaczego dziecka nie ma.
      powod: d.powod,
      zapisano: d.zapisano,
    };
  });

  const IconTyp = trening.typ === 'mecz' ? Trophy : Activity;

  return (
    <div className="max-w-2xl">
      <header className="mb-6 flex items-center gap-3 animate-fadeIn">
        <Link
          href={gdzieWrocic.href}
          aria-label={gdzieWrocic.etykieta}
          title={gdzieWrocic.etykieta}
          className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-green-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 flex items-center justify-center shadow-lg">
              <Users className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">Obecność</h1>
            <div className="text-xs text-fg-soft font-medium mt-0.5 truncate drop-shadow flex items-center gap-1.5">
              <IconTyp className="w-3.5 h-3.5" />
              <span>{formatTypWydarzenia(trening.typ)}</span>
              {trening.przeciwnik && <span>vs {trening.przeciwnik}</span>}
            </div>
          </div>
        </div>
      </header>

      <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-2xl p-4 mb-5 animate-fadeIn shadow-xl shadow-black/40">
        <div className="flex items-start gap-4">
          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {druzynaWydarzenia && (
              <div className="flex items-center gap-2 text-fg/90">
                <Users className="w-4 h-4 text-fg-muted flex-shrink-0" />
                <span className="font-semibold truncate">
                  {druzynaWydarzenia.rocznik ? `${druzynaWydarzenia.rocznik} · ` : ''}
                  {druzynaWydarzenia.nazwa}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2 text-fg/90">
              <CalendarIcon className="w-4 h-4 text-fg-muted flex-shrink-0" />
              <span className="font-medium">
                {formatDzienMiesiacPL(trening.data)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-fg/90">
              <Clock className="w-4 h-4 text-fg-muted flex-shrink-0" />
              <span className="font-medium">{trening.godzina}</span>
            </div>
            {trening.miejsce && (
              <div className="flex items-center gap-2 text-fg/90">
                <MapPin className="w-4 h-4 text-fg-muted flex-shrink-0" />
                <span className="truncate">{trening.miejsce}</span>
              </div>
            )}
          </div>
          <Link href={`/kalendarz/${trening.id}/edytuj`} className="group flex-shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-overlay-1 hover:bg-blue-500/15 border border-line text-fg-muted hover:text-info-strong text-xs font-semibold transition-all">
            <Pencil className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">Edytuj</span>
          </Link>
        </div>
      </div>

      {!zawodnicy || zawodnicy.length === 0 ? (
        <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-12 text-center animate-fadeIn shadow-xl shadow-black/40">
          <div className="w-16 h-16 rounded-3xl bg-surface-2/70 border border-line flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-fg-muted" strokeWidth={1.5} />
          </div>
          <h3 className="font-bold text-lg mb-2 text-fg drop-shadow">Brak zawodników</h3>
          <p className="text-sm text-fg-soft">Dodaj najpierw zawodników w zakładce Kadra.</p>
        </div>
      ) : (
        <ObecnoscForm
          treningId={idNum}
          zawodnicy={zawodnicy}
          wpisyTrenera={wpisyTrenera}
          deklaracje={deklaracjeWgZawodnika}
        />
      )}
    </div>
  );
}