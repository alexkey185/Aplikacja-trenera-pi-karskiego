import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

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
}: {
  zawodnicy: Zawodnik[];
  dotsMap: DotsMap;
  frekwencjaMap: FrekwencjaMap;
  last5Dates: Last5Date[];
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
            data-nazwisko={z.nazwisko}
            data-numer={z.numer ?? 9999}
            data-rocznik={z.rocznik ?? 0}
            data-obecni={fr.obecni}
            data-total={fr.total}
          >
            <Link
              href={`/zawodnicy/${z.id}`}
              className="flex items-center gap-2.5 md:gap-4 bg-slate-900/80 border border-white/10 hover:border-white/30 rounded-lg md:rounded-2xl px-2.5 md:px-4 py-2 md:py-3 hover:bg-slate-900 transition-all active:scale-[0.99]"
            >
              <div className="w-6 md:w-8 text-center flex-shrink-0">
                <span
                  data-ordinal
                  className="text-[11px] md:text-sm font-bold text-white/40 tabular-nums"
                >
                  {i + 1}.
                </span>
              </div>

              <div className="relative flex-shrink-0">
                <div className="w-8 h-8 md:w-12 md:h-12 rounded-md md:rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 border border-white/10 flex items-center justify-center font-bold text-white/70 text-[11px] md:text-base">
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
                <div className="font-semibold text-white text-sm md:text-base truncate leading-tight">
                  {z.imie} {z.nazwisko}
                </div>
                <div className="text-[10px] md:text-xs text-white/40 leading-tight truncate md:mt-0.5">
                  {z.rocznik ?? '-'}
                  {z.pozycja ? ` · ${z.pozycja}` : ''}
                </div>
              </div>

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
                    const title = w ? `${dateStr} · ${w.typ} - ${label}` : label;
                    const hideOnMobile = idx >= 3;
                    return (
                      <span
                        key={idx}
                        title={title}
                        aria-label={title}
                        className={`${hideOnMobile ? 'hidden sm:block' : 'block'} w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full ${kolorKropki(status)} ring-1 ring-black/30`}
                      />
                    );
                  })}
                </div>
              )}

              <span className="text-white/30 text-base md:text-xl flex-shrink-0 leading-none">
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
  if (status === 'obecny' || status === 'spozniony') return 'bg-green-400';
  if (status === 'nieobecny' || status === 'usprawiedliwiony') return 'bg-red-400';
  return 'bg-white/15';
}

function labelStatus(status: string): string {
  if (status === 'obecny') return 'Obecny';
  if (status === 'spozniony') return 'Spóźniony';
  if (status === 'nieobecny') return 'Nieobecny';
  if (status === 'usprawiedliwiony') return 'Usprawiedliwiony';
  return 'Brak wpisu';
}