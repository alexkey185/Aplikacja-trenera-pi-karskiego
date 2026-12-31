import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { getDzisISO } from '@/lib/dates';
import {
  czyPokazywacKafel,
  etykietaKontRodzicow,
  procentKontRodzicow,
} from '@/lib/konta-rodzicow';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { KadraToolbar } from './KadraToolbar';
import { KadraList } from './KadraList';
import { KontaRodzicow } from './KontaRodzicow';
import { PokryciePush } from './PokryciePush';
import { pobierzPokryciePush } from '@/lib/pokrycie-push-dane';
import {
  czyPokazywacPokryciePush,
  etykietaPokryciaPush,
  procentPokryciaPush,
} from '@/lib/pokrycie-push';
import { NewPlayerFAB } from '@/components/NewPlayerFAB';
import { odmianaZawodnikow } from '@/lib/odmiana';
import { DOMYSLNY_SORT_KADRY, sortujKadre } from '@/lib/kadra-sortowanie';

export const dynamic = 'force-dynamic';

type TreningZObecnoscia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  obecnosc: { zawodnik_id: number; status: string }[];
};

export default async function Kadra() {
  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const dzisISO = getDzisISO();

  const [
    activeDruzyna,
    druzyny,
    zawodnicyRes,
    treningiRes,
    frekwencjaRes,
    opiekunowieRes,
  ] = await Promise.all([
    getActiveDruzyna(),
    getDruzyny(),
    supabase
      .from('zawodnicy')
      .select('id, imie, nazwisko, rocznik, pozycja, numer')
      .eq('druzyna_id', druzynaId),
    supabase
      .from('treningi')
      .select('id, data, godzina, typ, obecnosc (zawodnik_id, status)')
      .eq('druzyna_id', druzynaId)
      .lte('data', dzisISO)
      .order('data', { ascending: false })
      .order('godzina', { ascending: false })
      .limit(5),
    supabase.rpc('get_frekwencja_zawodnikow', { p_druzyna_id: druzynaId }),
    // Kto ma już podpięte konto rodzica — jedna lekka kolumna, żeby lista
    // mogła oznaczyć zawodnika bez wchodzenia w jego kartę.
    supabase.from('zawodnik_opiekunowie').select('zawodnik_id'),
  ]);

  const zawodnicy = zawodnicyRes.data ?? [];
  const last5Raw = (treningiRes.data ?? []) as unknown as TreningZObecnoscia[];
  const last5Dates = last5Raw.map((t) => ({ data: t.data, typ: t.typ }));

  const statusMap = new Map<number, Map<number, string>>();
  for (const t of last5Raw) {
    for (const o of t.obecnosc ?? []) {
      if (!statusMap.has(o.zawodnik_id)) statusMap.set(o.zawodnik_id, new Map());
      statusMap.get(o.zawodnik_id)!.set(t.id, o.status);
    }
  }

  const dotsMap = new Map<number, string[]>();
  for (const z of zawodnicy) {
    const m = statusMap.get(z.id);
    dotsMap.set(z.id, last5Raw.map((t) => m?.get(t.id) ?? 'brak'));
  }

  const frekwencjaMap = new Map<number, { obecni: number; total: number }>();
  for (const row of frekwencjaRes.data ?? []) {
    frekwencjaMap.set(row.zawodnik_id, {
      obecni: Number(row.obecni),
      total: Number(row.total),
    });
  }

  // Już na serwerze lista jest w domyślnym porządku (Frekwencja) — ten sam
  // komparator działa potem w `KadraToolbar`, więc hydracja nie przestawia
  // wierszy na ekranie.
  const sortedZawodnicy = sortujKadre(
    zawodnicy.map((zawodnik) => {
      const frekwencja = frekwencjaMap.get(zawodnik.id) ?? { obecni: 0, total: 0 };
      return { ...zawodnik, ...frekwencja };
    }),
    DOMYSLNY_SORT_KADRY,
  );

  // RLS zwraca powiązania tylko z drużyn, w których jestem trenerem, ale
  // zawężamy dodatkowo do bieżącej kadry — reszta i tak nie trafi w listę.
  const idsKadry = new Set(zawodnicy.map((z) => z.id));
  const opiekunowieIds = new Set(
    (opiekunowieRes.data ?? [])
      .map((powiazanie) => powiazanie.zawodnik_id)
      .filter((id) => idsKadry.has(id)),
  );

  const isEmpty = zawodnicy.length === 0;

  // Liczby do kafla „Konta rodziców” są już w ręku: kadra i `opiekunowieIds`
  // (znacznik „ma konto rodzica” na liście). Zero dodatkowych zapytań.
  const kontaRodzicow = {
    zawodnikow: zawodnicy.length,
    zKontem: opiekunowieIds.size,
  };

  // Ile rodziców ma włączone powiadomienia push. Odczyt idzie service_role
  // (RLS `push_subscriptions` pokazuje tylko własne wiersze) i jest „best
  // effort” — `null` po prostu chowa kafel, zamiast wywalać całą kadrę.
  const pokryciePush = await pobierzPokryciePush(druzynaId);

  return (
    <div className="w-full max-w-screen-2xl">
      <header>
        <PageHeader
          title="Kadra"
          icon={Users}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={<TopBar druzyny={druzyny} activeId={druzynaId} />}
          className="mb-3 md:mb-4"
        />
      </header>

      {/* pb-32 na telefonie: FAB „+” (tylko mobile, patrz `NewPlayerFAB`) stoi
          nad pływającą kapsułą nawigacji i ma 56 px, więc z zapasem safe area
          sięga 128 px od dołu ekranu. Ostatnie wiersze listy muszą dać się
          przewinąć nad przycisk — ten sam powód co w `DashboardMobile`. */}
      <div className="max-w-3xl pb-32 md:max-w-5xl md:pb-0">
        {!isEmpty && (
          <div className="mb-3 md:mb-6">
            {/* Pigułka z liczbą kadry: nagłówek „Kadra” nie mówił, ile osób
                jest pod nim, a liczba zmienia się przy każdym dodaniu
                i usunięciu — stąd odmiana przez `odmianaZawodnikow`. */}
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-overlay-1 px-2.5 py-1 text-[11px] font-semibold text-fg-soft md:text-xs">
              <Users className="h-3 w-3 text-fg-muted md:h-3.5 md:w-3.5" aria-hidden="true" />
              {zawodnicy.length} {odmianaZawodnikow(zawodnicy.length)}
            </p>
            <KadraToolbar />
          </div>
        )}

        {czyPokazywacKafel(kontaRodzicow) && (
          <KontaRodzicow
            etykieta={etykietaKontRodzicow(kontaRodzicow)}
            procent={procentKontRodzicow(kontaRodzicow)}
          />
        )}

        {pokryciePush && czyPokazywacPokryciePush(pokryciePush) && (
          <PokryciePush
            etykieta={etykietaPokryciaPush(pokryciePush)}
            procent={procentPokryciaPush(pokryciePush)}
          />
        )}

        {isEmpty ? (
          <div className="bg-surface-1/80 border border-line rounded-2xl md:rounded-3xl p-8 md:p-12 text-center">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-surface-2/70 border border-line flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 md:w-10 md:h-10 text-ok" strokeWidth={1.5} />
            </div>
            <h3 className="font-bold text-base md:text-xl mb-1 md:mb-2 text-fg">
              Brak zawodników
            </h3>
            <p className="text-xs md:text-sm text-fg-muted mb-5 md:mb-6 max-w-xs mx-auto">
              Zacznijmy od składu. Dodaj pierwszego zawodnika.
            </p>
            <Link
              href="/zawodnicy/nowy"
              className="inline-flex items-center gap-2 bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-semibold px-4 md:px-5 py-2.5 md:py-3 rounded-xl md:rounded-2xl text-xs md:text-sm"
            >
              <Users className="w-4 h-4" />
              Dodaj pierwszego zawodnika
            </Link>
          </div>
        ) : (
          <>
            <KadraList
              zawodnicy={sortedZawodnicy}
              dotsMap={dotsMap}
              frekwencjaMap={frekwencjaMap}
              last5Dates={last5Dates}
              opiekunowieIds={opiekunowieIds}
            />
            <div
              id="kadra-empty-search"
              hidden
              className="text-center py-8 text-fg-muted text-sm"
            >
              Nie znaleziono zawodnika.
            </div>
          </>
        )}

        <NewPlayerFAB />
      </div>
    </div>
  );
}