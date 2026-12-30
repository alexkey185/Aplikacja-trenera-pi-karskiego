import Link from 'next/link';
import { ChevronRight, UserRoundCheck } from 'lucide-react';
import { ETYKIETA_OBECNOSCI, naStatusObecnosci } from '@/lib/statusy-obecnosci';
import { formatTypWydarzenia } from '@/lib/dashboard-prezentacja';

type Zawodnik = {
  id: number;
  imie: string;
  nazwisko: string;
  rocznik: number | null;
  pozycja: string | null;
  numer: number | null;
};

type DotsMap = Map<number, string[]>;
type FrekwencjaMap = Map<number, { obecni: number; total: number }>;
type Last5Date = { data: string; typ: string };

export function KadraList({
  zawodnicy,
  dotsMap,
  frekwencjaMap,
  last5Dates,
  opiekunowieIds,
}: {
  zawodnicy: Zawodnik[];
  dotsMap: DotsMap;
  frekwencjaMap: FrekwencjaMap;
  last5Dates: Last5Date[];
  /** Zawodnicy, do których podpięte jest konto rodzica. */
  opiekunowieIds: Set<number>;
}) {
  return (
    <ul id="kadra-list" className="space-y-1 md:space-y-2 list-none p-0 m-0">
      {zawodnicy.map((z, i) => {
        const dots = dotsMap.get(z.id) ?? [];
        const fr = frekwencjaMap.get(z.id) ?? { obecni: 0, total: 0 };

        return (
          <li
            key={z.id}
            data-search={`${z.imie} ${z.nazwisko} ${z.numer ?? ''} ${z.pozycja ?? ''}`.toLowerCase()}
            data-imie={z.imie}
            data-nazwisko={z.nazwisko}
            data-rocznik={z.rocznik ?? 0}
            data-obecni={fr.obecni}
            data-total={fr.total}
          >
            <Link
              href={`/zawodnicy/${z.id}`}
              className="flex items-center gap-2.5 md:gap-4 bg-surface-1/80 border border-line hover:border-line-strong rounded-lg md:rounded-2xl px-2.5 md:px-4 py-2 md:py-3 hover:bg-surface-1 transition-all active:scale-[0.99]"
            >
              <div className="w-6 md:w-8 text-center flex-shrink-0">
                <span
                  data-ordinal
                  className="text-[11px] md:text-sm font-bold text-fg-faint tabular-nums"
                >
                  {i + 1}.
                </span>
              </div>

              <div className="relative flex-shrink-0">
                <div className="w-8 h-8 md:w-12 md:h-12 rounded-md md:rounded-xl bg-gradient-to-br from-surface-3 to-surface-2 border border-line flex items-center justify-center font-bold text-fg-soft text-[11px] md:text-base">
                  {z.imie.charAt(0)}
                  {z.nazwisko.charAt(0)}
                </div>
                {z.numer != null && (
                  <div className="absolute -bottom-1 -right-1.5 md:-bottom-1.5 md:-right-2 px-1 md:px-1.5 py-[1px] md:py-0.5 rounded-md bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 border border-amber-200/60 text-slate-900 text-[8px] md:text-[10px] font-black leading-none shadow-lg shadow-amber-500/40 tabular-nums">
                    #{z.numer}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="font-semibold text-fg text-sm md:text-base truncate leading-tight">
                  {z.imie} {z.nazwisko}
                </div>
                <div className="text-[10px] md:text-xs text-fg-faint leading-tight truncate md:mt-0.5">
                  {z.rocznik ?? '-'}
                  {z.pozycja ? ` · ${z.pozycja}` : ''}
                </div>
              </div>

              {opiekunowieIds.has(z.id) && (
                <span
                  data-opiekun
                  title="Rodzic ma podpięte konto"
                  aria-label="Rodzic ma podpięte konto"
                  className="flex items-center gap-1 flex-shrink-0 rounded-md border border-blue-400/40 bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-info-strong"
                >
                  <UserRoundCheck className="w-3 h-3" />
                  <span className="hidden md:inline">rodzic</span>
                </span>
              )}

              {dots.length > 0 && (
                <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 flex-shrink-0">
                  {dots.map((status, idx) => {
                    const w = last5Dates[idx];
                    const dateStr = w
                      ? new Date(w.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                          day: '2-digit',
                          month: '2-digit',
                        })
                      : '';
                    const label = labelStatus(status);
                    const title = w ? `${dateStr} · ${formatTypWydarzenia(w.typ)} - ${label}` : label;
                    const hideOnMobile = idx >= 3;
                    return (
                      <span
                        key={idx}
                        title={title}
                        aria-label={title}
                        className={`${hideOnMobile ? 'hidden sm:block' : 'block'} w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full ${kolorKropki(status)} ring-1 ring-line-strong`}
                      />
                    );
                  })}
                </div>
              )}

              <span className="text-fg-faint text-base md:text-xl flex-shrink-0 leading-none">
                <ChevronRight className="w-4 h-4 md:w-5 md:h-5" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function kolorKropki(status: string): string {
  const stan = naStatusObecnosci(status);
  if (stan === 'obecny') return 'bg-green-400';
  if (stan === 'nieobecny') return 'bg-red-400';
  return 'bg-overlay-3';
}

function labelStatus(status: string): string {
  const stan = naStatusObecnosci(status);
  return stan ? ETYKIETA_OBECNOSCI[stan] : 'Brak wpisu';
}