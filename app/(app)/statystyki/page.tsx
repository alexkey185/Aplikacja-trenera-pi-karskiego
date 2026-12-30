import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaId, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { pad2, toISO, formatMiesiac } from '@/lib/dates';
import { TopBar } from '@/components/TopBar';
import { MiesiacDropdown } from '@/components/MiesiacDropdown';
import { OkresDropdown } from '@/components/OkresDropdown';
import { PageHeader } from '@/components/PageHeader';
import { PlakietkaDruzyny } from '@/components/PlakietkaDruzyny';
import { ArrowLeft, BarChart3, Calendar as CalendarIcon } from 'lucide-react';
import { StatystykiClient } from './StatystykiClient';
import {
  OPCJE_FILTRU_TYPU,
  normalizujFiltrTypu,
  parametrRpcTypu,
  type FiltrTypu,
} from '@/lib/statystyki-filtr';
import type {
  MiesiacStat,
  RankingZBraki,
  TreningBezWpisow,
  WierszRankingu,
  Zakres,
} from '@/lib/statystyki-types';

/** Kształt odpowiedzi RPC `get_statystyki_druzyny`. */
type StatystykiRpc = {
  stats?: {
    total_treningi?: number;
    total_wpisy?: number;
    obecni_razem?: number;
    treningi_z_wpisami?: number;
    treningi_zwykle?: number;
    treningi_motoryczne?: number;
    treningi_bez_wpisow?: TreningBezWpisow[];
  };
  ranking?: WierszRankingu[];
  miesiace?: Array<{ iso: string; treningi: number; procent: number | null }>;
};


function getZakres(okres: string, m?: string): Zakres {
  const dzis = new Date();
  const rok = dzis.getFullYear();
  const miesiac = dzis.getMonth();

  if (okres === '30dni') {
    const od = new Date(dzis); od.setDate(od.getDate() - 30);
    return { od: toISO(od), do: toISO(dzis), label: 'Ostatnie 30 dni', typ: '30dni' };
  }
  if (okres === '3mies') {
    const od = new Date(dzis); od.setDate(od.getDate() - 90);
    return { od: toISO(od), do: toISO(dzis), label: 'Ostatnie 3 miesiące', typ: '3mies' };
  }
  if (okres === 'sezon') {
    const rokStart = miesiac >= 7 ? rok : rok - 1; // Poprawka dla sierpnia (miesiac 7)
    return { od: toISO(new Date(rokStart, 7, 1)), do: toISO(new Date(rokStart + 1, 5, 30)), label: `Sezon ${rokStart}/${String(rokStart + 1).slice(2)}`, typ: 'sezon' };
  }
  if (okres === 'month' && m && /^\d{4}-\d{2}$/.test(m)) {
    const [rr, mm] = m.split('-').map(Number);
    const od = new Date(rr, mm - 1, 1);
    const do_ = new Date(rr, mm, 0);
    const nazwa = od.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    return { od: toISO(od), do: toISO(do_), label: nazwa.charAt(0).toUpperCase() + nazwa.slice(1), typ: 'month' };
  }
  return { od: '1900-01-01', do: toISO(new Date()), label: 'Cały okres', typ: 'all' };
}

function formatKrotkaMiesiac(iso: string): string {
  const [rr, mm] = iso.split('-').map(Number);
  const label = new Date(rr, mm - 1, 1).toLocaleDateString('pl-PL', { month: 'short' }).replace('.', '');
  return label.charAt(0).toUpperCase() + label.slice(1, 3);
}

function formatZakres(od: string, do_: string): string {
  const d1 = new Date(od + 'T00:00:00'); const d2 = new Date(do_ + 'T00:00:00');
  return `${pad2(d1.getDate())}.${pad2(d1.getMonth() + 1)}.${d1.getFullYear()} - ${pad2(d2.getDate())}.${pad2(d2.getMonth() + 1)}.${d2.getFullYear()}`;
}

export default async function Statystyki({ searchParams }: { searchParams: Promise<{ okres?: string; m?: string; typ?: string }> }) {
  const params = await searchParams;
  const dzis = new Date();
  const biezacyMiesiac = `${dzis.getFullYear()}-${pad2(dzis.getMonth() + 1)}`;
  const okres = params.okres ?? 'month';
  const m = params.m ?? (okres === 'month' ? biezacyMiesiac : undefined);
  // Filtr rodzaju zajęć mieszka w adresie razem z okresem — odświeżenie strony
  // i link wstecz zachowują wybór, a nieznana wartość spada bezpiecznie do „all”.
  const filtrTypu: FiltrTypu = normalizujFiltrTypu(params.typ);

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) redirect('/druzyny/nowa');

  const [activeDruzyna, druzyny] = await Promise.all([
    getActiveDruzyna(),
    getDruzyny(),
  ]);
  const zakres = getZakres(okres, m);

  // OPTYMALIZACJA: Dwa zapytania równolegle (Promise.all)
  const [rpcStats, rpcMiesiace] = await Promise.all([
    supabase.rpc('get_statystyki_druzyny', {
      p_druzyna_id: druzynaId,
      p_od: zakres.od,
      p_do: zakres.do,
      p_miesiace: 6,
      // `all` → brak parametru (DEFAULT NULL w RPC = wszystkie typy), żeby
      // starsze buildy i wywołania z 4 argumentami dalej działały tak samo.
      p_typ: parametrRpcTypu(filtrTypu) ?? undefined,
    }),
    supabase.rpc('get_miesiace_druzyny', { p_druzyna_id: druzynaId })
  ]);

  const raw = (rpcStats.data ?? {}) as StatystykiRpc;
  const stats = {
    total_treningi: Number(raw.stats?.total_treningi ?? 0),
    total_wpisy: Number(raw.stats?.total_wpisy ?? 0),
    obecni_razem: Number(raw.stats?.obecni_razem ?? 0),
    treningi_z_wpisami: Number(raw.stats?.treningi_z_wpisami ?? 0),
    treningi_zwykle: Number(raw.stats?.treningi_zwykle ?? 0),
    treningi_motoryczne: Number(raw.stats?.treningi_motoryczne ?? 0),
    treningi_bez_wpisow: (raw.stats?.treningi_bez_wpisow ?? []) as TreningBezWpisow[],
  };
  const ranking = raw.ranking ?? [];
  const miesiace = raw.miesiace ?? [];

  const unikalneMiesiace = ((rpcMiesiace.data ?? []) as { miesiac: string }[]).map((r) => r.miesiac);

  const totalWpisy = stats.total_wpisy;
  const obecniRazem = stats.obecni_razem;
  const procentOgolem = totalWpisy > 0 ? Math.round((obecniRazem / totalWpisy) * 100) : 0;
  const treningiZWpisami = stats.treningi_z_wpisami;

  const rankingZBraki: RankingZBraki[] = ranking.map((r) => ({ ...r, brakuje: treningiZWpisami - r.wpisy }));
  const liczbaDoPoprawy = rankingZBraki.filter((r) => r.procent < 70).length;
  const miesiaceWykres: MiesiacStat[] = miesiace.map((mm) => ({ ...mm, label: formatKrotkaMiesiac(mm.iso) }));
  const najlepszy = miesiaceWykres
    .filter((mm) => mm.procent !== null)
    .sort((a, b) => (b.procent ?? 0) - (a.procent ?? 0))[0];

  const miesiaceDropdown = unikalneMiesiace.map((mm: string) => {
    const monthRow = miesiaceWykres.find((x) => x.iso === mm);
    return { iso: mm, label: formatMiesiac(mm), treningi: monthRow?.treningi ?? 0, procent: monthRow?.procent ?? 0 };
  });

  const PRESETY = [{ key: '30dni', label: 'Ostatnie 30 dni' }, { key: '3mies', label: 'Ostatnie 3 miesiące' }, { key: 'sezon', label: 'Ten sezon' }, { key: 'all', label: 'Cały okres' }];
  // `typ` jedzie razem z okresem w każdym linku — przełączenie okresu nie może
  // gubić wybranego rodzaju zajęć (i odwrotnie).
  const okresUrl = (o: string, mm?: string, typ: FiltrTypu = filtrTypu) => {
    const p = new URLSearchParams(); p.set('okres', o); if (mm) p.set('m', mm);
    if (typ !== 'all') p.set('typ', typ);
    return `/statystyki?${p.toString()}`;
  };
  const parametryTypu = filtrTypu === 'all' ? undefined : { typ: filtrTypu };
  const biezacyOkres = zakres.typ === 'month' ? 'month' : zakres.typ;
  const biezacyM = zakres.typ === 'month' ? m : undefined;

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-6">
        <PageHeader
          title="Dane"
          icon={BarChart3}
          logoUrl={activeDruzyna?.logo_url ?? null}
          color="purple"
          actions={
            <>
              <Link
                href="/kadra"
                aria-label="Wróć do kadry"
                className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg transition-colors hover:bg-surface-1 md:flex"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <TopBar druzyny={druzyny} activeId={druzynaId} />
            </>
          }
        />
        <div className="mt-2">
          <PlakietkaDruzyny nazwa={activeDruzyna?.nazwa ?? null} />
        </div>
      </header>

      <div className="mb-5 bg-surface-1/80 backdrop-blur-md border border-line rounded-2xl p-3 md:p-4 relative z-30">
        <div className="lg:hidden">
          <div className="flex items-center gap-2 mb-2"><CalendarIcon className="w-4 h-4 text-fg-muted" /><span className="text-xs font-bold text-fg-muted uppercase tracking-widest">Okres</span></div>
          <OkresDropdown presety={PRESETY} miesiace={miesiaceDropdown} aktywnyPreset={zakres.typ === 'month' ? null : zakres.typ} aktywnyMiesiac={zakres.typ === 'month' ? m ?? null : null} parametry={parametryTypu} />
        </div>
        <div className="hidden lg:flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-shrink-0"><CalendarIcon className="w-4 h-4 text-fg-muted" /><span className="text-xs font-bold text-fg-muted uppercase tracking-widest">Okres</span></div>
          <div className="flex gap-1.5 flex-wrap">
            {PRESETY.map((p) => {
              const active = zakres.typ === p.key;
              return <Link key={p.key} href={okresUrl(p.key)} className={`px-3 md:px-4 py-2 rounded-xl border text-xs md:text-sm font-semibold transition-all ${active ? 'bg-green-500/15 border-green-400/50 text-ok' : 'bg-overlay-1 border-line text-fg-soft hover:bg-overlay-2 hover:border-line-strong'}`}>{p.label}</Link>;
            })}
            <MiesiacDropdown miesiace={miesiaceDropdown} aktywny={zakres.typ === 'month' ? m ?? null : null} sort="obecnosci" parametry={parametryTypu} />
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs text-fg-muted"><span>Zakres: <span className="text-fg/80 font-semibold">{formatZakres(zakres.od, zakres.do)}</span></span></div>
        </div>

        {/* Przełącznik rodzaju zajęć — 3 segmenty w jednym wierszu także na
            360 px. Linki (nie select), więc działa odświeżenie i „wstecz”. */}
        <div className="mt-3 border-t border-line pt-2.5">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-fg-muted">Rodzaj zajęć</span>
          </div>
          <div
            role="group"
            aria-label="Rodzaj zajęć"
            data-testid="statystyki-filtr-typu"
            className="grid w-full grid-cols-3 gap-1.5 sm:max-w-sm"
          >
            {OPCJE_FILTRU_TYPU.map((opcja) => {
              const aktywny = filtrTypu === opcja.key;
              const aktywnyMotoryczny = aktywny && opcja.key === 'trening_motoryczny';
              return (
                <Link
                  key={opcja.key}
                  href={okresUrl(biezacyOkres, biezacyM, opcja.key)}
                  aria-current={aktywny ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl border px-1 text-xs font-semibold transition-all sm:text-sm ${
                    aktywnyMotoryczny
                      ? 'border-motor/60 bg-motor/15 text-motor'
                      : aktywny
                        ? 'border-ok/60 bg-ok/15 text-ok'
                        : 'border-line bg-overlay-1 text-fg-soft hover:border-line-strong hover:bg-overlay-2'
                  }`}
                >
                  {opcja.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <StatystykiClient 
        zakres={zakres} filtrTypu={filtrTypu} totalTreningi={stats.total_treningi} totalWpisy={totalWpisy} obecniRazem={obecniRazem} procentOgolem={procentOgolem}
        treningiZWpisami={treningiZWpisami} treningiZwykle={stats.treningi_zwykle} treningiMotoryczne={stats.treningi_motoryczne} treningiBezWpisow={stats.treningi_bez_wpisow} rankingZBraki={rankingZBraki} liczbaDoPoprawy={liczbaDoPoprawy}
        miesiaceWykres={miesiaceWykres} najlepszy={najlepszy} m={m}
      />
    </div>
  );
}