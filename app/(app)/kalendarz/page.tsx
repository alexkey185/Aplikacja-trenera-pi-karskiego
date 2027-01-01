import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { getDzisISO } from '@/lib/dates';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { KalendarzKlient } from './KalendarzKlient';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { Calendar as CalendarIcon, Download } from 'lucide-react';
import type { OkresWolny } from '@/lib/okresy-wolne';
import type { WydarzenieKalendarza } from './types';

export const dynamic = 'force-dynamic';

export default async function KalendarzPage() {
  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const [activeDruzyna, druzyny] = await Promise.all([getActiveDruzyna(), getDruzyny()]);
  const teamIds = druzyny.map((druzyna) => druzyna.id);

  const dzis = getDzisISO();
  const rokBiezacy = Number(dzis.slice(0, 4));
  // Okno ±1 rok: kalendarz przełącza miesiące bez kolejnych zapytań, a zapytanie
  // nadal zwraca tylko garść wierszy (kilkaset wydarzeń na drużynę).
  const od = `${rokBiezacy - 1}-01-01`;
  const doRoku = `${rokBiezacy + 1}-12-31`;

  const [{ data: treningi, error: treningiError }, { data: okresy, error: okresyError }] =
    await Promise.all([
      supabase
        .from('treningi')
        .select(
          'id, data, godzina, typ, przeciwnik, miejsce, cykl_id, is_home, wynik_gospodarzy, wynik_gosci, odwolany, powod_odwolania, druzyna_id',
        )
        .in('druzyna_id', teamIds)
        .gte('data', od)
        .lte('data', doRoku)
        .order('data')
        .order('godzina'),
      // Wszystkie przerwy drużyn trenera: kalendarz maluje tylko te z aktywnej
      // drużyny (filtruje klient), a panel „Okresy wolne” potrzebuje całej
      // listy, żeby pokazać, że przerwa dotyczy też innych drużyn.
      supabase
        .from('okresy_wolne')
        .select('id, druzyna_id, nazwa, od, do_dnia')
        .in('druzyna_id', teamIds)
        .gte('do_dnia', od)
        .lte('od', doRoku),
    ]);

  if (treningiError) throw new Error(`Nie udało się pobrać kalendarza: ${treningiError.message}`);
  // Brak tabeli okresów wolnych (migracja jeszcze nie wdrożona) nie może
  // wywalić całego kalendarza — pokazujemy go bez zaznaczonych przerw.
  if (okresyError) console.error('Nie udało się pobrać okresów wolnych:', okresyError.message);

  const druzynyMap = new Map(druzyny.map((druzyna) => [druzyna.id, druzyna]));

  const wydarzenia: WydarzenieKalendarza[] = (treningi ?? []).map((trening) => {
    const druzyna = druzynyMap.get(trening.druzyna_id);

    return {
      id: trening.id,
      data: trening.data,
      godzina: trening.godzina,
      typ: trening.typ,
      przeciwnik: trening.przeciwnik,
      miejsce: trening.miejsce,
      cykl_id: trening.cykl_id,
      is_home: trening.is_home,
      wynik_gospodarzy: trening.wynik_gospodarzy,
      wynik_gosci: trening.wynik_gosci,
      odwolany: trening.odwolany,
      powod_odwolania: trening.powod_odwolania,
      druzyna_id: trening.druzyna_id,
      druzyna_nazwa: druzyna?.nazwa ?? null,
      druzyna_kolor: druzyna?.kolor ?? null,
      druzyna_rocznik: druzyna?.rocznik ?? null,
    };
  });

  const okresyWolne: OkresWolny[] = okresy ?? [];

  return (
    <div className="w-full max-w-screen-2xl overflow-hidden">
      <header className="mb-4 sm:mb-6">
        <PageHeader
          title="Kalendarz"
          icon={CalendarIcon}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={
            <>
              {/* Wejście do eksportu planu tygodnia (A4 / PDF / WhatsApp) —
                  na telefonie sama ikona 44×44, od `md` ikona z podpisem. */}
              <Link
                href="/kalendarz/eksport"
                aria-label="Eksport planu tygodnia (PDF / druk)"
                className="inline-flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg md:w-auto md:gap-2 md:px-3"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden text-sm font-semibold md:inline">Eksport</span>
              </Link>
              <TopBar druzyny={druzyny} activeId={druzynaId} />
            </>
          }
        />
      </header>

      <KalendarzKlient
        wydarzenia={wydarzenia}
        okresyWolne={okresyWolne}
        druzyny={druzyny.map((druzyna) => ({ id: druzyna.id, nazwa: druzyna.nazwa }))}
        aktywnaDruzynaId={druzynaId}
        dzis={dzis}
        rokBiezacy={rokBiezacy}
      />
    </div>
  );
}
