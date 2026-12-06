'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toISO } from '@/lib/dates';
import { formatDzienTyg, getKolorDruzyny, wybierzDniMobile } from '@/lib/dashboard-prezentacja';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Siatka tygodnia pulpitu desktopowego: 3 kafelki na mobile, 7 na desktopie.
 * Obliczenia (okno dni mobilnych, kolory) przeniesione do
 * `lib/dashboard-prezentacja.ts` — tu zostaje sam widok.
 */
export function SiatkaTygodnia({
  dniISO,
  poniedzialekISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  selectedDate,
  eventMap,
  onWybierzDzien,
}: {
  dniISO: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  selectedDate: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  onWybierzDzien: (dataISO: string) => void;
}) {
  const dni = dniISO.map((iso) => new Date(iso + 'T00:00:00'));
  const dniMobile = wybierzDniMobile(dniISO, dzisISO);

  const klasaKafelka = (czyDzis: boolean, czyWybrany: boolean) =>
    czyDzis
      ? 'bg-gradient-to-b from-green-500/20 to-green-700/5 border-2 border-green-400/50 shadow-lg shadow-green-500/20'
      : czyWybrany
        ? 'bg-gradient-to-b from-blue-500/25 to-blue-700/10 border-2 border-blue-400/60 ring-2 ring-blue-400/20 shadow-lg shadow-blue-500/20'
        : '';

  return (
    <div className="mb-5 animate-fadeIn rounded-3xl border border-surface-2 bg-surface-1/90 p-4 shadow-2xl shadow-black/60">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={`/dashboard?w=${prevWeek}`}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg transition-colors hover:bg-overlay-3"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <div className="px-2 text-center">
          <div className="text-sm font-bold capitalize text-fg">
            {new Date(poniedzialekISO + 'T00:00:00').toLocaleDateString('pl-PL', {
              day: '2-digit',
              month: 'long',
            })}{' '}
            -{' '}
            {new Date(niedzielaISO + 'T00:00:00').toLocaleDateString('pl-PL', {
              day: '2-digit',
              month: 'long',
            })}
          </div>
          {jestWTygodniu && (
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-ok">
              Bieżący tydzień
            </div>
          )}
        </div>
        <Link
          href={`/dashboard?w=${nextWeek}`}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-overlay-1 text-fg transition-colors hover:bg-overlay-3"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 md:hidden">
        {dniMobile.map((dataISO) => {
          const dzien = new Date(dataISO + 'T00:00:00');
          const eventy = eventMap[dataISO] ?? [];
          const czyDzis = dataISO === dzisISO;
          const czyWybrany = dataISO === selectedDate;
          return (
            <button
              key={dataISO}
              onClick={() => onWybierzDzien(dataISO)}
              className={`relative flex min-h-[120px] flex-col items-center justify-center rounded-2xl p-3 text-left transition-all ${
                klasaKafelka(czyDzis, czyWybrany) ||
                'border border-line bg-surface-2/60 hover:border-line-strong'
              }`}
            >
              <div
                className={`mb-1 text-[10px] font-bold uppercase tracking-widest ${
                  czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'
                }`}
              >
                {formatDzienTyg(dzien)}
              </div>
              <div
                className={`text-3xl font-black leading-none ${
                  czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'
                }`}
              >
                {dzien.getDate()}
              </div>
              {eventy.length > 0 && (
                <div className="mt-3 flex gap-1.5">
                  {eventy.slice(0, 4).map((e, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full shadow-sm ${getKolorDruzyny(e.druzyna_kolor)}`}
                    />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="hidden grid-cols-7 gap-2 md:grid">
        {dni.map((dzien) => {
          const dataISO = toISO(dzien);
          const eventy = eventMap[dataISO] ?? [];
          const czyDzis = dataISO === dzisISO;
          const czyWybrany = dataISO === selectedDate;
          return (
            <button
              key={dataISO}
              onClick={() => onWybierzDzien(dataISO)}
              className={`group relative flex min-h-[160px] flex-col rounded-2xl p-3 text-left transition-all hover:-translate-y-0.5 ${
                klasaKafelka(czyDzis, czyWybrany) ||
                'border border-line-soft bg-surface-2/50 hover:border-line-strong hover:bg-surface-2'
              }`}
            >
              <div className="mb-2 w-full flex-shrink-0">
                <div
                  className={`text-[10px] font-bold uppercase tracking-widest ${
                    czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'
                  }`}
                >
                  {formatDzienTyg(dzien)}
                </div>
                <div
                  className={`mt-0.5 text-2xl font-black leading-none ${
                    czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'
                  }`}
                >
                  {dzien.getDate()}
                </div>
              </div>

              {eventy.length > 0 && (
                <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                  {eventy.slice(0, 4).map((e, idx) => (
                    <div
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full shadow-md ${getKolorDruzyny(e.druzyna_kolor)}`}
                    />
                  ))}
                </div>
              )}

              {czyDzis && (
                <div className="absolute -top-1 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-green-400 shadow-lg shadow-green-400/60" />
              )}
              {czyWybrany && !czyDzis && (
                <div className="absolute -top-1 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-blue-400 shadow-lg shadow-blue-400/60" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

