'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { MONTHS_PL } from '@/lib/dates';
import {
  domyslnyDzienWMiesiacu,
  liczbaWydarzenWMiesiacu,
  liczbaWydarzenWRoku,
  miesiacKlucz,
} from '@/lib/kalendarz-miesiac';
import { okresDlaDnia, type OkresWolny } from '@/lib/okresy-wolne';
import { nazwaSwieta } from '@/lib/swieta';
import { MIESIACE_SKROT, TYP_STYL } from './constants';
import { OkresyWolnePanel } from './OkresyWolnePanel';
import { PanelDnia } from './PanelDnia';
import { SiatkaMiesiaca } from './SiatkaMiesiaca';
import { StatystykiMiesiaca } from './StatystykiMiesiaca';
import type { WydarzenieKalendarza } from './types';
import { grupujPoDniach } from './utils';

/**
 * Kalendarz trenera — jeden widok na telefon i komputer.
 *
 * Wcześniej telefon dostawał osobną listę tygodni, a komputer siatkę miesiąca;
 * wyglądały jak dwa różne ekrany i tylko desktop pokazywał liczby wydarzeń.
 * Teraz oba widoki rysują tę samą siatkę miesiąca, a cała logika (podział na
 * dni, liczenie miesięcy) jest w `lib/kalendarz-miesiac.ts`.
 *
 * Dane przychodzą z serwera jednym zapytaniem na okno ±1 rok, więc zmiana
 * miesiąca i kliknięcie dnia są natychmiastowe — bez kolejnych zapytań.
 */
export function KalendarzKlient({
  wydarzenia,
  okresyWolne,
  dzis,
  rokBiezacy,
}: {
  wydarzenia: readonly WydarzenieKalendarza[];
  okresyWolne: readonly OkresWolny[];
  /** Dzisiejsza data `YYYY-MM-DD` (liczona na serwerze, w strefie Warszawy). */
  dzis: string;
  rokBiezacy: number;
}) {
  const rokMin = rokBiezacy - 1;
  const rokMax = rokBiezacy + 1;
  const biezacyMiesiacIdx = Number(dzis.slice(5, 7)) - 1;

  const mapa = useMemo(() => grupujPoDniach(wydarzenia), [wydarzenia]);

  const [rok, setRok] = useState(rokBiezacy);
  const [miesiacIdx, setMiesiacIdx] = useState(biezacyMiesiacIdx);
  const [wybrany, setWybrany] = useState(() =>
    domyslnyDzienWMiesiacu(grupujPoDniach(wydarzenia), rokBiezacy, biezacyMiesiacIdx, dzis),
  );

  const licznikiMiesiecy = useMemo(() => liczbaWydarzenWRoku(mapa, rok), [mapa, rok]);
  const liczbaWMiesiacu = liczbaWydarzenWMiesiacu(mapa, rok, miesiacIdx);

  const wydarzeniaDnia = mapa[wybrany] ?? [];
  const swieto = nazwaSwieta(wybrany);
  const okresWolnyDnia = okresDlaDnia(wybrany, okresyWolne);

  const wydarzeniaMiesiaca = useMemo(() => {
    const prefiks = miesiacKlucz(rok, miesiacIdx);
    return Object.values(mapa)
      .flat()
      .filter((wydarzenie) => wydarzenie.data.startsWith(prefiks));
  }, [mapa, rok, miesiacIdx]);

  function pokazMiesiac(rokDocelowy: number, idxDocelowy: number) {
    if (rokDocelowy < rokMin || rokDocelowy > rokMax) return;
    setRok(rokDocelowy);
    setMiesiacIdx(idxDocelowy);
    // Po zmianie miesiąca zaznaczamy dzień, który ma treść — inaczej panel
    // dnia pokazywałby pusty 1. dzień miesiąca mimo zaplanowanych zajęć.
    setWybrany(domyslnyDzienWMiesiacu(mapa, rokDocelowy, idxDocelowy, dzis));
  }

  const przesun = (delta: number) => {
    const suma = rok * 12 + miesiacIdx + delta;
    pokazMiesiac(Math.floor(suma / 12), ((suma % 12) + 12) % 12);
  };

  const wBiezacymMiesiacu = rok === rokBiezacy && miesiacIdx === biezacyMiesiacIdx;

  return (
    <div className="w-full pb-24 xl:pb-8">
      <section
        className="mb-3 rounded-2xl border border-line bg-surface-1/80 p-2"
        aria-label="Wybór miesiąca"
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => przesun(-1)}
            disabled={rok === rokMin && miesiacIdx === 0}
            aria-label="Poprzedni miesiąc"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-sm font-bold capitalize text-fg">
              {MONTHS_PL[miesiacIdx]} {rok}
            </span>
            <span className="rounded-full border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted tabular-nums">
              {liczbaWMiesiacu}
            </span>
            {!wBiezacymMiesiacu && (
              <button
                type="button"
                onClick={() => pokazMiesiac(rokBiezacy, biezacyMiesiacIdx)}
                className="text-[10px] font-semibold text-ok transition-colors hover:text-green-400"
              >
                Dziś
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => przesun(1)}
            disabled={rok === rokMax && miesiacIdx === 11}
            aria-label="Następny miesiąc"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-2/70 text-fg-soft transition-colors hover:bg-surface-2 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="-mx-0.5 flex gap-1 overflow-x-auto px-0.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {MIESIACE_SKROT.map((skrot, idx) => {
            const aktywny = idx === miesiacIdx;
            const ile = licznikiMiesiecy[idx];

            return (
              <button
                key={skrot}
                type="button"
                onClick={() => pokazMiesiac(rok, idx)}
                aria-pressed={aktywny}
                aria-label={`${MONTHS_PL[idx]} — ${ile} wydarzeń`}
                className={`flex min-w-[44px] flex-1 flex-col items-center rounded-xl border px-1 py-1 transition-colors ${
                  aktywny
                    ? 'border-green-500/50 bg-green-500/15 text-fg'
                    : 'border-transparent text-fg-muted hover:bg-surface-2/70'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wide">{skrot}</span>
                <span
                  className={`text-[11px] font-semibold tabular-nums ${
                    ile === 0 ? 'text-fg-faint' : aktywny ? 'text-ok' : 'text-fg-soft'
                  }`}
                >
                  {ile}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-3 md:gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-2xl border border-line bg-surface-1/90 p-2.5 shadow-lg md:p-4">
          <SiatkaMiesiaca
            rok={rok}
            miesiacIdx={miesiacIdx}
            dni={mapa}
            wybrany={wybrany}
            dzis={dzis}
            okresyWolne={okresyWolne}
            onWybierz={setWybrany}
          />

          <Legenda />
        </section>

        <div className="space-y-3">
          <PanelDnia
            iso={wybrany}
            wydarzenia={wydarzeniaDnia}
            dzis={dzis}
            swieto={swieto}
            okresWolny={okresWolnyDnia}
          />

          <StatystykiMiesiaca wydarzenia={wydarzeniaMiesiaca} />

          <OkresyWolnePanel okresy={okresyWolne} />
        </div>
      </div>

      <Link
        href={`/kalendarz/nowy?data=${wybrany}`}
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-fg shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-all hover:bg-green-400 hover:scale-105 active:scale-95 md:right-8 xl:bottom-8"
      >
        <Plus className="h-6 w-6" strokeWidth={3} />
      </Link>
    </div>
  );
}

function Legenda() {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[10px] text-fg-muted">
      {Object.entries(TYP_STYL).map(([typ, styl]) => (
        <span key={typ} className="inline-flex items-center gap-1">
          <span className={`h-1.5 w-1.5 rounded-full ${styl.kropka}`} aria-hidden="true" />
          {styl.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        okres wolny
      </span>
      <span className="inline-flex items-center gap-1 font-semibold text-danger">święto</span>
    </div>
  );
}

