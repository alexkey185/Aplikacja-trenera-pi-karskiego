'use client';

import Link from 'next/link';
import {
  TrendingUp,
  Users,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Calendar as CalendarIcon,
  Trophy,
  BarChart3,
} from 'lucide-react';
import { formatMiesiac, formatDataKrotka } from '@/lib/dates';
import { inicjalyZawodnika } from '@/lib/inicjaly';
import { odmienPoLiczbie } from '@/lib/dashboard-prezentacja';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import type { StatystykiClientProps } from '@/lib/statystyki-types';
import type { LucideIcon } from 'lucide-react';

/** Poziomy osi Y wykresu frekwencji — wspólne dla etykiet i linii siatki. */
const OS_Y = [100, 75, 50, 25, 0] as const;

const FORMY_MOTORYCZNE = ['trening motoryczny', 'treningi motoryczne', 'treningów motorycznych'] as const;

export function StatystykiClient({
  zakres, filtrTypu, totalTreningi, totalWpisy, obecniRazem, procentOgolem,
  treningiZWpisami, treningiZwykle, treningiMotoryczne, treningiBezWpisow,
  rankingZBraki, liczbaDoPoprawy, miesiaceWykres, najlepszy, m
}: StatystykiClientProps) {
  const nieobecniRazem = totalWpisy - obecniRazem;
  const maLuki = treningiBezWpisow.length > 0;
  const tylkoMotoryczne = filtrTypu === 'trening_motoryczny';
  const brakZajec = totalTreningi === 0;

  /** Nagłówek listy zaległości odmieniony wg aktywnego filtra rodzaju zajęć. */
  const opisZaleglosci = tylkoMotoryczne
    ? `${treningiBezWpisow.length} ${odmienPoLiczbie(treningiBezWpisow.length, FORMY_MOTORYCZNE)} bez zapisanej obecności`
    : treningiBezWpisow.length === 1
      ? '1 trening bez zapisanej obecności'
      : `${treningiBezWpisow.length} treningi bez zapisanej obecności`;

  const doPoprawy = rankingZBraki.filter((r) => r.procent < 70).sort((a, b) => a.procent - b.procent);

  return (
    <div className="space-y-5 animate-fadeIn">
      {maLuki && (
        <div className="bg-amber-500/10 border border-amber-400/40 rounded-2xl p-4 md:p-5 shadow-lg shadow-amber-500/10">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5 text-warn" strokeWidth={2.5} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-warn-soft text-sm md:text-base">
                {opisZaleglosci}
              </div>
              <div className="text-xs md:text-sm text-warn-soft/70 mt-1 leading-relaxed">
                W okresie <strong className="text-warn-soft">{zakres.label}</strong> masz zaległe {tylkoMotoryczne ? 'zajęcia motoryczne' : 'treningi'}.
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {treningiBezWpisow.slice(0, 3).map((t) => (
                  <Link key={t.id} href={linkObecnosci(t.id, 'statystyki')} className="inline-flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-warn-soft text-xs font-semibold transition-all">
                    <CalendarIcon className="w-3.5 h-3.5" />
                    {formatDataKrotka(t.data)}
                    <span className="text-warn font-bold">Uzupełnij →</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pusty stan: przy filtrze „Motoryczny” (albo „Trening”) w okresie bez
          takich zajęć ekran nie może pokazywać mylącego „0%” i wykresu bez
          wyjaśnienia — procent liczy się tylko z wpisów (brak dzielenia przez
          zero), a kafelek frekwencji dostaje kreskę zamiast zera. */}
      {brakZajec && (
        <div
          role="status"
          data-testid="statystyki-pusty-stan"
          className="rounded-2xl border border-line bg-surface-1/80 p-4 md:p-5 backdrop-blur-md"
        >
          <div className="text-sm font-bold text-fg">
            {tylkoMotoryczne
              ? 'Brak zajęć motorycznych'
              : filtrTypu === 'trening'
                ? 'Brak zwykłych treningów'
                : 'Brak wydarzeń'}{' '}
            w okresie <span className="text-ok">{zakres.label}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            {tylkoMotoryczne || filtrTypu === 'trening'
              ? 'Wybierz inny okres albo przełącz rodzaj zajęć na „Wszystkie”.'
              : 'Wybierz inny okres albo dodaj wydarzenie w kalendarzu.'}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-2.5">
        <Kafelek
          label="Frekwencja"
          value={totalWpisy > 0 ? `${procentOgolem}%` : '—'}
          sub={`${totalWpisy} wpisów`}
          icon={TrendingUp}
          color="green"
        />
        <Kafelek
          label={tylkoMotoryczne ? 'Motoryczne' : 'Treningi'}
          value={totalTreningi}
          sub={
            filtrTypu === 'all' && treningiMotoryczne > 0
              ? `${treningiZwykle} piłk. · ${treningiMotoryczne} motor.`
              : zakres.label
          }
          icon={CalendarIcon}
          color="blue"
        />
        <Kafelek label="Zawodnicy" value={rankingZBraki.length} sub="z wpisami" icon={Users} color="purple" />
        <Kafelek label="Do poprawy" value={liczbaDoPoprawy} sub="Frekwencja < 70%" icon={AlertTriangle} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 md:p-6 shadow-2xl shadow-black/60">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-fg/80 sm:text-sm sm:tracking-widest">
                  {/* Na telefonie krótki tytuł bez dywizu na końcu wiersza —
                      pełna wersja wraca od `sm`, gdzie jest miejsce. */}
                  <span className="whitespace-nowrap sm:hidden">Frekwencja · 6 mies.</span>
                  <span className="hidden sm:inline">Frekwencja — ostatnie 6 miesięcy</span>
                </h3>
              </div>
              {najlepszy && (
                <div className="shrink-0 text-right leading-tight">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-fg-faint sm:text-[10px] sm:tracking-widest">Najlepszy</div>
                  <div className="text-xs font-bold text-ok sm:text-base">{formatMiesiac(najlepszy.iso).split(' ')[0]} · {najlepszy.procent}%</div>
                </div>
              )}
            </div>

            {/*
              Wykres to DWA osobne wiersze — i to jest cała poprawka układu:
              1. góra (`h-48`) to wyłącznie obszar rysowania: oś Y, linie
                 siatki i słupki. Etykiety miesięcy NIE żyją w tym obszarze,
                 więc słupek nigdy nie nachodzi na nazwę miesiąca;
              2. dół to osobny wiersz etykiet osi X POD linią 0%, z tym
                 samym lewym offsetem co oś Y i tą samą siatką 6 kolumn.
              `h-full` na każdym kontenerze pośrednim jest obowiązkowe:
              WebKit/Safari nie rozwiąże `height: %` słupka, gdy rodzic ma
              wysokość `auto` — na iPhonie słupki zapadały się do 0 px.
            */}
            <div className="relative h-48" data-testid="statystyki-wykres">
              {/* 20 px zapasu nad linią 100% na etykietę wartości (np. 100%). */}
              <div className="absolute inset-x-0 bottom-0 top-5 flex gap-2 sm:gap-3">
                <div className="relative w-9 shrink-0">
                  {OS_Y.map((v) => (
                    <span
                      key={v}
                      className={`absolute right-1 text-[10px] leading-none tabular-nums text-fg-faint ${
                        v === 0 ? 'translate-y-0' : v === 100 ? '-translate-y-full' : 'translate-y-1/2'
                      }`}
                      style={{ bottom: `${v}%` }}
                    >
                      {v}%
                    </span>
                  ))}
                </div>

                <div className="relative h-full flex-1">
                  <div className="pointer-events-none absolute inset-0" aria-hidden>
                    {OS_Y.map((v) => (
                      <div
                        key={v}
                        className={`absolute inset-x-0 border-t ${
                          v === 0 ? 'border-line' : 'border-dashed border-line-soft'
                        }`}
                        style={{ bottom: `${v}%` }}
                      />
                    ))}
                  </div>

                  <div className="relative grid h-full grid-cols-6 grid-rows-1 items-end gap-1.5 sm:gap-3">
                    {miesiaceWykres.map((mm) => {
                      const isEmpty = mm.procent === null;
                      const isSelected = zakres.typ === 'month' && m === mm.iso;
                      return (
                        <div key={mm.iso} className="relative flex h-full flex-col items-center justify-end">
                          {!isEmpty && (
                            <div
                              className="absolute left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold leading-none text-fg sm:text-xs"
                              style={{ bottom: `${mm.procent}%` }}
                            >
                              {mm.procent}%
                            </div>
                          )}
                          <div
                            className={`w-full rounded-t-lg transition-all ${
                              isEmpty
                                ? 'h-1 bg-surface-3/40'
                                : isSelected
                                  ? 'bg-gradient-to-t from-ok to-ok-strong shadow-lg ring-2 ring-ok/60'
                                  : 'bg-gradient-to-t from-ok to-ok-strong shadow-lg'
                            }`}
                            style={isEmpty ? undefined : { height: `${mm.procent}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Wiersz etykiet osi X — fizycznie poza obszarem rysowania. */}
            <div className="mt-2 flex gap-2 sm:gap-3">
              <div className="w-9 shrink-0" aria-hidden />
              <div className="grid flex-1 grid-cols-6 gap-1.5 sm:gap-3" data-testid="statystyki-miesiace">
                {miesiaceWykres.map((mm) => {
                  const isSelected = zakres.typ === 'month' && m === mm.iso;
                  return (
                    <div
                      key={mm.iso}
                      className={`whitespace-nowrap text-center text-[10px] font-medium leading-none sm:text-xs ${
                        isSelected
                          ? 'font-bold text-ok'
                          : mm.procent === null
                            ? 'text-fg-faint'
                            : 'text-fg-muted'
                      }`}
                    >
                      {mm.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 md:p-6 shadow-2xl shadow-black/60">
             <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="w-4 h-4 text-info" strokeWidth={2.5} />
              <h3 className="text-xs md:text-sm font-bold text-fg/80 uppercase tracking-widest">Rozkład obecności</h3>
            </div>
            <p className="text-xs text-fg-muted mb-5">Wszystkie wpisy z <strong className="text-fg-soft">{zakres.label}</strong> ({totalWpisy} wpisów z {treningiZWpisami} treningów)</p>
            
            {totalWpisy > 0 && (
              <div className="flex items-center gap-6 md:gap-8 flex-wrap">
                <div className="relative flex-shrink-0">
                  <svg width="160" height="160" viewBox="0 0 160 160">
                    <circle cx="80" cy="80" r="65" fill="none" stroke="var(--color-line)" strokeWidth="22" />
                    <circle cx="80" cy="80" r="65" fill="none" stroke="var(--color-ok-solid)" strokeWidth="22" strokeDasharray={`${(obecniRazem / totalWpisy) * 408} 408`} transform="rotate(-90 80 80)" />
                    <circle cx="80" cy="80" r="65" fill="none" stroke="var(--color-danger)" strokeWidth="22" strokeDasharray={`${(nieobecniRazem / totalWpisy) * 408} 408`} strokeDashoffset={-((obecniRazem / totalWpisy) * 408)} transform="rotate(-90 80 80)" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-3xl font-black text-fg leading-none">{procentOgolem}%</div>
                    <div className="text-[10px] text-fg-muted uppercase tracking-widest mt-1">Frekwencja</div>
                  </div>
                </div>
                <div className="flex-1 min-w-[240px] grid grid-cols-1 sm:grid-cols-2 gap-3">
                   <div className="flex items-center gap-3 bg-green-500/10 border border-green-400/30 rounded-2xl p-3">
                      <div className="w-11 h-11 rounded-xl bg-green-500/20 border border-green-400/40 flex items-center justify-center flex-shrink-0"><CheckCircle2 className="w-5 h-5 text-ok" /></div>
                      <div className="flex-1 min-w-0"><div className="text-2xl font-black text-fg">{obecniRazem}</div><div className="text-xs text-ok font-semibold">Obecny</div></div>
                   </div>
                   <div className="flex items-center gap-3 bg-red-500/10 border border-red-400/30 rounded-2xl p-3">
                      <div className="w-11 h-11 rounded-xl bg-red-500/20 border border-red-400/40 flex items-center justify-center flex-shrink-0"><XCircle className="w-5 h-5 text-danger" /></div>
                      <div className="flex-1 min-w-0"><div className="text-2xl font-black text-fg">{nieobecniRazem}</div><div className="text-xs text-danger font-semibold">Nieobecny</div></div>
                   </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1 space-y-5">
          <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 shadow-2xl shadow-black/60">
            <div className="flex items-center gap-2 mb-1">
              <Trophy className="w-4 h-4 text-warn" strokeWidth={2.5} />
              <h3 className="text-xs md:text-sm font-bold text-fg/80 uppercase tracking-widest">Ranking zawodników</h3>
            </div>
            <p className="text-xs text-fg-muted mb-4">{zakres.label} · {rankingZBraki.length} zawodników</p>

            {rankingZBraki.length === 0 ? (
              <div className="text-center py-8 text-sm text-fg-faint">Brak danych w tym okresie</div>
            ) : (
              <ul className="space-y-1.5">
                {rankingZBraki.map((r, i) => {
                  const colorClass = r.procent >= 80 ? 'text-ok' : r.procent >= 60 ? 'text-warn' : 'text-danger';
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-2.5 px-2.5 rounded-xl hover:bg-overlay-1 transition-colors">
                      <div className="w-9 h-9 rounded-lg border border-line bg-overlay-1 flex items-center justify-center flex-shrink-0"><span className="text-xs font-bold text-fg-soft">{i + 1}</span></div>
                      <Link href={`/zawodnicy/${r.id}`} className="flex min-h-11 flex-1 min-w-0 flex-col justify-center">
                        <div className="text-sm font-semibold text-fg truncate">{r.imie} {r.nazwisko}</div>
                        <div className="text-[10px] text-fg-muted">{r.obecnosci} z {treningiZWpisami} {r.brakuje > 0 && <span className="text-warn font-semibold">· brak {r.brakuje}</span>}</div>
                      </Link>
                      <div className="text-right flex-shrink-0">
                        <div className={`text-sm font-black leading-none ${colorClass}`}>{r.obecnosci}</div>
                        <div className="text-[10px] text-fg-faint mt-0.5">{r.procent}%</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {doPoprawy.length > 0 && (
             <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5 shadow-2xl shadow-black/60">
                <div className="flex items-center gap-2 mb-3"><AlertTriangle className="w-4 h-4 text-danger" strokeWidth={2.5} /><h3 className="text-xs font-bold text-danger/90 uppercase tracking-widest">Wymaga uwagi</h3></div>
                <ul className="space-y-2">
                  {doPoprawy.slice(0, 5).map((r) => {
                    const inicjaly = inicjalyZawodnika(r.imie, r.nazwisko);
                    const colorClass = r.procent >= 60 ? 'text-warn' : 'text-danger';
                    return (
                      <li key={r.id} className="flex items-center gap-2.5 py-2 px-2.5 rounded-lg bg-red-500/5 border border-red-400/15">
                        <div className="w-8 h-8 rounded-lg bg-surface-3 border border-line flex items-center justify-center text-[10px] font-bold text-fg-soft flex-shrink-0">{inicjaly}</div>
                        <Link href={`/zawodnicy/${r.id}`} className="flex min-h-11 flex-1 min-w-0 flex-col justify-center">
                          <div className="text-xs font-semibold text-fg truncate">{r.imie} {r.nazwisko}</div>
                        </Link>
                        <div className={`text-sm font-black ${colorClass}`}>{r.procent}%</div>
                      </li>
                    );
                  })}
                </ul>
             </div>
          )}
        </div>
      </div>
    </div>
  );
}

type KafelekProps = {
  label: string;
  value: string | number;
  sub: string;
  icon: LucideIcon;
  color: 'green' | 'blue' | 'purple' | 'red';
};

function Kafelek({ label, value, sub, icon: Icon, color }: KafelekProps) {
  const colors = {
    green: 'from-green-500/20 to-green-700/10 border-green-400/30 text-ok bg-green-500/20 border-green-400/40',
    blue: 'from-blue-500/20 to-blue-700/10 border-blue-400/30 text-info bg-blue-500/20 border-blue-400/40',
    purple: 'from-purple-500/20 to-purple-700/10 border-purple-400/30 text-fun bg-purple-500/20 border-purple-400/40',
    red: 'from-red-500/20 to-red-700/10 border-red-400/30 text-danger bg-red-500/20 border-red-400/40'
  }[color];

  return (
    <div className={`rounded-xl lg:rounded-lg px-2.5 lg:px-3 py-2 lg:py-2.5 bg-gradient-to-br ${colors?.split(' ')[0]} ${colors?.split(' ')[1]} border ${colors?.split(' ')[2]} shadow-sm shadow-black/20`}>
      <div className="flex items-center gap-1.5 mb-1">
        <div className={`w-5 h-5 rounded-md ${colors?.split(' ')[4]} border ${colors?.split(' ')[5]} flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-3 h-3 ${colors?.split(' ')[3]}`} strokeWidth={2.5} />
        </div>
        <div className="text-[9px] font-bold text-fg-muted uppercase tracking-wider truncate">{label}</div>
      </div>
      <div className="text-lg md:text-xl font-black text-fg leading-none">{value}</div>
      <div className="text-[9px] text-fg-muted mt-0.5 leading-tight truncate">{sub}</div>
    </div>
  );
}