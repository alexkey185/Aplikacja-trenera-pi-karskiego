import Link from 'next/link';
import { BarChart3, ChevronRight, Clock, Plus, Users } from 'lucide-react';
import {
  etykietaDruzyny,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorBorder,
  kolorPaskaFrekwencji,
  obliczProcentFrekwencji,
} from '@/lib/dashboard-prezentacja';
import { IkonaTypu } from '@/components/dashboard/IkonaTypu';
import { LicznikiWydarzenia } from '@/components/dashboard/LicznikiObecnosci';
import { PigulkaDeklaracji } from '@/components/dashboard/PigulkaDeklaracji';
import { maDeklaracje, type PodsumowanieDeklaracji } from '@/lib/deklaracje';
import type { DruzynaPulpitu, StatsMap, TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Dolna część pulpitu mobilnego: karta frekwencji, nadchodzące wydarzenia,
 * szybkie akcje i przycisk dodawania wydarzenia (FAB).
 *
 * Frekwencja dotyczy aktywnej drużyny, więc karta podpisuje się jej nazwą
 * w kolorze drużyny — po przełączeniu drużyny w nagłówku widać, czyje to
 * statystyki.
 *
 * W „Nadchodzące” wiersz pokazuje dwie różne informacje o tym samym
 * wydarzeniu: pigułkę z listy obecności (po prawej, tylko fajka/krzyżyk)
 * i pigułkę deklaracji rodziców (pod opisem, z szarym zegarem i podpisem
 * „deklaracje”).
 */
export function StopkaMobile({
  frekwencjaMiesiaca,
  nadchodzace,
  stats,
  deklaracje = {},
  druzyna = null,
  grafikWszystkichDruzyn = false,
}: {
  frekwencjaMiesiaca: { obecni: number; total: number };
  nadchodzace: TreningZObecnoscia[];
  /** Liczniki obecnych/nieobecnych per wydarzenie — plakietki w każdym wierszu. */
  stats: StatsMap;
  /** Odpowiedzi rodziców per wydarzenie — pigułka „✓ 7 │ ✗ 1 │ 🕐 7”. */
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
  druzyna?: DruzynaPulpitu | null;
  /** „Nadchodzące” pokazują wydarzenia wszystkich drużyn trenera. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const procent = obliczProcentFrekwencji(frekwencjaMiesiaca);

  return (
    <>
      <Link
        href="/statystyki"
        className="mb-4 block rounded-2xl border border-line bg-surface-1/70 p-4 active:bg-surface-2"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <BarChart3 className="h-4 w-4 text-ok" />
          <span className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Frekwencja · {new Date().toLocaleDateString('pl-PL', { month: 'long' })}
          </span>
          {druzyna && (
            <span
              className={`ml-auto max-w-full truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getKolorBadge(
                druzyna.kolor,
              )}`}
            >
              {druzyna.nazwa}
            </span>
          )}
        </div>
        <div className="mb-2 flex items-baseline gap-2">
          <span className="text-4xl font-black leading-none tabular-nums text-fg">
            {procent ?? '—'}
          </span>
          {procent !== null && <span className="text-xl font-bold text-fg-faint">%</span>}
          <span className="ml-auto text-xs text-fg-muted">
            {frekwencjaMiesiaca.total > 0
              ? `${frekwencjaMiesiaca.obecni} / ${frekwencjaMiesiaca.total}`
              : 'Brak wpisów'}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-0/60">
          <div
            className={`h-full rounded-full ${kolorPaskaFrekwencji(procent)}`}
            style={{ width: `${procent ?? 0}%` }}
          />
        </div>
      </Link>

      {nadchodzace.length > 0 && (
        <section className="mb-4">
          <div className="mb-2 flex items-center gap-2 px-1">
            <Clock className="h-3.5 w-3.5 text-info" />
            <span className="text-xs font-bold uppercase tracking-widest text-fg-soft">
              Nadchodzące
            </span>
            {grafikWszystkichDruzyn && (
              <span className="ml-auto rounded-md border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold text-fg-faint">
                wszystkie drużyny
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            {nadchodzace.map((trening) => {
              const data = new Date(trening.data + 'T00:00:00');
              const etykieta = etykietaDruzyny(trening);
              return (
                <Link
                  key={trening.id}
                  href={`/kalendarz/${trening.id}/obecnosc`}
                  className={`flex items-center gap-3 rounded-xl border-l-4 bg-surface-1/70 p-3 active:bg-surface-2 ${getKolorBorder(
                    trening.druzyna_kolor,
                  )}`}
                >
                  <div className="flex h-10 w-10 flex-shrink-0 flex-col items-center justify-center rounded-lg bg-surface-2 text-fg">
                    <span className="mb-0.5 text-[9px] font-bold leading-none">
                      {String(data.getMonth() + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-black leading-none">{data.getDate()}</span>
                  </div>
                  <IkonaTypu typ={trening.typ} className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-fg">
                        {formatTypWydarzenia(trening.typ)}
                        {trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''}
                      </span>
                      {etykieta && (
                        <span
                          className={`flex-shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getKolorBadge(
                            trening.druzyna_kolor,
                          )}`}
                        >
                          {etykieta}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs text-fg-muted">
                      {trening.godzina}
                      {trening.miejsce ? ` · ${trening.miejsce}` : ''}
                    </div>
                    {maDeklaracje(deklaracje[trening.id]) && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <PigulkaDeklaracji podsumowanie={deklaracje[trening.id]} />
                        <span
                          aria-hidden="true"
                          className="text-[9px] font-bold uppercase tracking-wider text-fg-faint"
                        >
                          deklaracje
                        </span>
                      </div>
                    )}
                  </div>
                  <LicznikiWydarzenia stats={stats} id={trening.id} />
                  <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-2">
        <Link
          href="/kadra"
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <Users className="h-4 w-4" />
          Kadra
        </Link>
        <Link
          href="/statystyki"
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <BarChart3 className="h-4 w-4" />
          Statystyki
        </Link>
      </section>

      <Link
        href="/kalendarz/nowy"
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-fg shadow-2xl shadow-green-500/50 hover:bg-green-400 active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={3} />
      </Link>
    </>
  );
}
