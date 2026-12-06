'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Clock, BarChart3 as BarChart3Icon, Plus, X, Calendar as CalendarIcon, CalendarDays, MapPin, ClipboardCheck, ArrowRight } from 'lucide-react';
import { getDzisISO, toISO } from '@/lib/dates';
import { zapiszWynikLubNotatke } from './actions';
import { toast } from 'sonner';
import { EventCard } from '@/components/EventCard';

type TreningZObecnoscia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  notatki: string | null;
  cykl_id: string | null;
  is_home?: boolean | null;
  wynik_gospodarzy?: number | null;
  wynik_gosci?: number | null;
  obecnosc: { trening_id: number; status: string }[] | null;
  druzyna_kolor?: string | null;
  druzyna_nazwa?: string | null;
};

type StatsMap = Record<string, { obecni: number; nieobecni: number }>;
type AttendanceToCheck = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  druzyna_nazwa?: string | null;
};

function formatDzienTyg(date: Date) {
  return date.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', '');
}

function formatLiczbeWydarzen(liczba: number) {
  const ostatnieDwie = liczba % 100;
  if (liczba === 1) return 'wydarzenie';
  if (liczba % 10 >= 2 && liczba % 10 <= 4 && (ostatnieDwie < 12 || ostatnieDwie > 14)) {
    return 'wydarzenia';
  }
  return 'wydarzeń';
}

const getKolorDruzyny = (kolor: string | null | undefined) => {
  switch (kolor) {
    case 'green': return 'bg-green-500';
    case 'blue': return 'bg-blue-500';
    case 'purple': return 'bg-purple-500';
    case 'orange': return 'bg-orange-500';
    case 'red': return 'bg-red-500';
    case 'yellow': return 'bg-yellow-500';
    case 'pink': return 'bg-pink-500';
    case 'slate': return 'bg-slate-500';
    default: return 'bg-blue-500';
  }
};

const getKolorBorder = (kolor: string | null | undefined) => {
  switch (kolor) {
    case 'green': return 'border-l-green-500';
    case 'blue': return 'border-l-blue-500';
    case 'purple': return 'border-l-purple-500';
    case 'orange': return 'border-l-orange-500';
    case 'red': return 'border-l-red-500';
    case 'yellow': return 'border-l-yellow-500';
    case 'pink': return 'border-l-pink-500';
    case 'slate': return 'border-l-slate-500';
    default: return 'border-l-blue-500';
  }
};

export function DashboardClient({
  initialDni, poniedzialekISO, niedzielaISO, prevWeek, nextWeek, jestWTygodniu,
  eventMap, stats, frekwencjaMiesiaca, godzinaTeraz, attendanceToCheck,
}: {
  initialDni: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  eventMap: Record<string, TreningZObecnoscia[]>;
  stats: StatsMap;
  frekwencjaMiesiaca: { obecni: number; total: number };
  godzinaTeraz: string;
  attendanceToCheck: AttendanceToCheck[];
}) {
  const dzisStr = getDzisISO();
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (dzisStr >= poniedzialekISO && dzisStr <= niedzielaISO) return dzisStr;
    return poniedzialekISO;
  });
  
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (selectedDate < poniedzialekISO || selectedDate > niedzielaISO) {
      setSelectedDate(dzisStr >= poniedzialekISO && dzisStr <= niedzielaISO ? dzisStr : poniedzialekISO);
    }
  }, [poniedzialekISO, niedzielaISO, selectedDate, dzisStr]);

  const [, startTransition] = useTransition();
  const dni = initialDni.map((iso) => new Date(iso + 'T00:00:00'));
  const selectedEvents = eventMap[selectedDate] ?? [];
  const selectedDateObj = new Date(selectedDate + 'T00:00:00');
  const wydarzeniaDzis = [...(eventMap[dzisStr] ?? [])].sort((a, b) =>
    a.godzina.localeCompare(b.godzina),
  );
  const najblizszeWydarzenie = Object.values(eventMap)
    .flat()
    .filter((wydarzenie) =>
      wydarzenie.data > dzisStr ||
      (wydarzenie.data === dzisStr && wydarzenie.godzina.slice(0, 5) >= godzinaTeraz),
    )
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))[0];

  const dniMobile = (() => {
    const startIdx = dni.findIndex((d) => toISO(d) === dzisStr);
    if (startIdx === -1) return dni.slice(0, 3);
    const start = dni.slice(startIdx, startIdx + 3);
    const brakuje = 3 - start.length;
    if (brakuje > 0) {
      const prev = dni.slice(0, startIdx).slice(-brakuje);
      return [...prev, ...start];
    }
    return start;
  })();

  const handleSaveNotatka = (id: number, e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await zapiszWynikLubNotatke(id, formData);
      if (res?.error) toast.error('Błąd zapisu', { description: res.error });
      else if (res?.success) toast.success('Notatka zapisana');
    });
  };

  const handleDayClick = (dateStr: string) => {
    setSelectedDate(dateStr);
    setIsModalOpen(true);
  };

  return (
    <div>
      {attendanceToCheck.length > 0 && (
        <section
          aria-label="Obecność do sprawdzenia"
          className="mb-5 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4"
        >
          <div className="flex items-start gap-3">
            <ClipboardCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-warn-strong" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-warn-soft">
                Obecność do sprawdzenia
              </h2>
              <p className="mt-1 text-xs text-warn-soft/70">
                Po terminie bez wpisów obecności: {attendanceToCheck.length}.
              </p>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {attendanceToCheck.map((event) => (
              <Link
                key={event.id}
                href={`/kalendarz/${event.id}/obecnosc`}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-0/40 px-3 py-2.5 text-sm text-fg/90 transition-colors hover:bg-surface-0/70"
              >
                <span className="min-w-0 truncate">
                  {new Date(event.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                    day: 'numeric',
                    month: 'short',
                  })}
                  {' · '}
                  {event.godzina.slice(0, 5)}
                  {' · '}
                  {event.typ}
                  {event.przeciwnik && ` vs ${event.przeciwnik}`}
                  {event.druzyna_nazwa && ` · ${event.druzyna_nazwa}`}
                </span>
                <span className="flex flex-shrink-0 items-center gap-1 text-xs font-semibold text-warn-strong">
                  Uzupełnij
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {jestWTygodniu && (
        <section
          aria-label="Podsumowanie dnia"
          className="hidden md:grid md:grid-cols-[minmax(190px,0.8fr)_minmax(0,2fr)] items-start gap-5 rounded-3xl border border-surface-2 bg-surface-1/90 p-5 mb-5 shadow-xl shadow-black/40"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-green-500/10 text-ok">
              <CalendarDays className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ok">Dzisiaj</p>
              <p className="mt-0.5 text-sm font-bold capitalize text-fg">
                {new Date(dzisStr + 'T00:00:00').toLocaleDateString('pl-PL', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </p>
              <p className="mt-0.5 text-xs text-fg-muted">
                {wydarzeniaDzis.length} {formatLiczbeWydarzen(wydarzeniaDzis.length)} w planie
              </p>
            </div>
          </div>

          <div className="min-w-0 border-l border-line pl-5">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              {wydarzeniaDzis.length > 0 ? 'Dzisiejsze wydarzenia' : 'Najbliższe wydarzenie'}
            </p>
            {wydarzeniaDzis.length > 0 ? (
              <div className="space-y-2">
                {wydarzeniaDzis.map((wydarzenie) => (
                  <div
                    key={wydarzenie.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-line-soft bg-overlay-1 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold capitalize text-fg">
                        {wydarzenie.godzina.slice(0, 5)} · {wydarzenie.typ}
                        {wydarzenie.przeciwnik && ` vs ${wydarzenie.przeciwnik}`}
                        {wydarzenie.druzyna_nazwa && (
                          <span className="font-medium text-fg-muted"> · {wydarzenie.druzyna_nazwa}</span>
                        )}
                      </p>
                      {wydarzenie.miejsce && (
                        <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-fg-muted">
                          <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-danger" />
                          {wydarzenie.miejsce}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/kalendarz/${wydarzenie.id}/obecnosc`}
                      className="flex flex-shrink-0 items-center gap-2 rounded-lg bg-green-500/10 px-3 py-2 text-xs font-bold text-ok-strong transition-colors hover:bg-green-500/20"
                      aria-label={`Obecność: ${wydarzenie.typ}, ${wydarzenie.godzina.slice(0, 5)}`}
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Obecność
                    </Link>
                  </div>
                ))}
              </div>
            ) : najblizszeWydarzenie ? (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-line-soft bg-overlay-1 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold capitalize text-fg">
                    {najblizszeWydarzenie.typ}
                    {najblizszeWydarzenie.przeciwnik && ` vs ${najblizszeWydarzenie.przeciwnik}`}
                    {najblizszeWydarzenie.druzyna_nazwa && (
                      <span className="font-medium text-fg-muted"> · {najblizszeWydarzenie.druzyna_nazwa}</span>
                    )}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-info" />
                      {new Date(najblizszeWydarzenie.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })}
                      {' · '}
                      {najblizszeWydarzenie.godzina.slice(0, 5)}
                    </span>
                    {najblizszeWydarzenie.miejsce && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-danger" />
                        <span className="max-w-56 truncate">{najblizszeWydarzenie.miejsce}</span>
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/kalendarz/${najblizszeWydarzenie.id}/obecnosc`}
                  className="flex flex-shrink-0 items-center gap-2 rounded-lg bg-green-500/10 px-3 py-2 text-xs font-bold text-ok-strong transition-colors hover:bg-green-500/20"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Obecność
                </Link>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-fg-muted">Brak kolejnych wydarzeń w najbliższym planie.</p>
                <Link
                  href="/kalendarz"
                  className="flex flex-shrink-0 items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-bold text-fg-soft transition-colors hover:bg-overlay-1 hover:text-fg"
                >
                  Otwórz kalendarz
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 mb-5 animate-fadeIn shadow-2xl shadow-black/60">
        <div className="flex items-center justify-between mb-4">
          <Link href={`/dashboard?w=${prevWeek}`} className="w-9 h-9 rounded-xl bg-overlay-1 hover:bg-overlay-3 border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0">
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <div className="text-center px-2">
            <div className="font-bold text-fg text-sm capitalize">
              {new Date(poniedzialekISO + 'T00:00:00').toLocaleDateString('pl-PL', { day: '2-digit', month: 'long' })} - {new Date(niedzielaISO + 'T00:00:00').toLocaleDateString('pl-PL', { day: '2-digit', month: 'long' })}
            </div>
            {jestWTygodniu && <div className="text-[10px] text-ok font-bold uppercase tracking-widest mt-0.5">Bieżący tydzień</div>}
          </div>
          <Link href={`/dashboard?w=${nextWeek}`} className="w-9 h-9 rounded-xl bg-overlay-1 hover:bg-overlay-3 border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0">
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {/* WIDOK MOBILE */}
        <div className="md:hidden grid grid-cols-3 gap-2">
          {dniMobile.map((d, i) => {
            const dataStr = toISO(d);
            const eventy = eventMap[dataStr] ?? [];
            const czyDzis = dataStr === dzisStr;
            const czyWybrany = dataStr === selectedDate;
            return (
              <button 
                key={i} 
                onClick={() => handleDayClick(dataStr)} 
                className={`relative rounded-2xl p-3 transition-all min-h-[120px] flex flex-col items-center justify-center text-left ${czyDzis ? 'bg-gradient-to-b from-green-500/20 to-green-700/5 border-2 border-green-400/50 shadow-lg shadow-green-500/20' : czyWybrany ? 'bg-gradient-to-b from-blue-500/25 to-blue-700/10 border-2 border-blue-400/60 ring-2 ring-blue-400/20 shadow-lg shadow-blue-500/20' : 'bg-surface-2/60 border border-line hover:border-line-strong'}`}
              >
                <div className={`text-[10px] uppercase tracking-widest font-bold mb-1 ${czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'}`}>{formatDzienTyg(d)}</div>
                <div className={`text-3xl font-black leading-none ${czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'}`}>{d.getDate()}</div>
                
                {eventy.length > 0 && (
                  <div className="flex gap-1.5 mt-3">
                    {eventy.slice(0, 4).map((e, idx) => (
                      <div key={idx} className={`w-2.5 h-2.5 rounded-full ${getKolorDruzyny(e.druzyna_kolor)} shadow-sm`} />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* WIDOK DESKTOP */}
        <div className="hidden md:grid grid-cols-7 gap-2">
          {dni.map((d, i) => {
            const dataStr = toISO(d);
            const eventy = eventMap[dataStr] ?? [];
            const czyDzis = dataStr === dzisStr;
            const czyWybrany = dataStr === selectedDate;
            return (
              <button 
                key={i} 
                onClick={() => handleDayClick(dataStr)} 
                className={`group relative rounded-2xl p-3 transition-all hover:-translate-y-0.5 min-h-[160px] flex flex-col text-left ${czyDzis ? 'bg-gradient-to-b from-green-500/20 to-green-700/5 border-2 border-green-400/50 shadow-lg shadow-green-500/20' : czyWybrany ? 'bg-gradient-to-b from-blue-500/25 to-blue-700/10 border-2 border-blue-400/60 ring-2 ring-blue-400/20 shadow-lg shadow-blue-500/20' : 'bg-surface-2/50 border border-line-soft hover:border-line-strong hover:bg-surface-2'}`}
              >
                <div className="mb-2 flex-shrink-0 w-full">
                  <div className={`text-[10px] uppercase tracking-widest font-bold ${czyDzis ? 'text-ok-strong' : czyWybrany ? 'text-info-strong' : 'text-fg-faint'}`}>{formatDzienTyg(d)}</div>
                  <div className={`text-2xl font-black leading-none mt-0.5 ${czyDzis ? 'text-ok' : czyWybrany ? 'text-info-strong' : 'text-fg'}`}>{d.getDate()}</div>
                </div>
                
                {eventy.length > 0 && (
                  <div className="absolute bottom-3 left-0 right-0 flex gap-1.5 justify-center">
                    {eventy.slice(0, 4).map((e, idx) => (
                      <div key={idx} className={`w-2.5 h-2.5 rounded-full ${getKolorDruzyny(e.druzyna_kolor)} shadow-md`} />
                    ))}
                  </div>
                )}

                {czyDzis && <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-green-400 rounded-full shadow-lg shadow-green-400/60" />}
                {czyWybrany && !czyDzis && <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-blue-400 rounded-full shadow-lg shadow-blue-400/60" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fadeIn">
        <div className="hidden md:block bg-surface-1/90 border border-surface-2 rounded-3xl p-5 shadow-xl shadow-black/40">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-3.5 h-3.5 text-info" />
            <h2 className="text-xs font-bold text-fg-soft uppercase tracking-widest">Nadchodzące</h2>
          </div>
          {(() => {
            const wszystkie = Object.values(eventMap).flat().filter((t) => t.data > dzisStr).sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina)).slice(0, 3);
            if (wszystkie.length === 0) return <div className="text-center py-6 text-fg-faint text-sm">Brak</div>;
            return (
              <div className="space-y-2">
                {wszystkie.map((t) => (
                  <Link key={t.id} href={`/kalendarz/${t.id}/obecnosc`} className={`flex items-center gap-3 p-3 rounded-xl border-l-4 ${getKolorBorder(t.druzyna_kolor)} bg-overlay-1 hover:bg-overlay-2 transition-all`}>
                    <div className="flex-shrink-0 text-center w-10">
                      <div className="text-[10px] text-fg-faint uppercase font-bold">{new Date(t.data + 'T00:00:00').toLocaleDateString('pl-PL', { month: 'short' })}</div>
                      <div className="text-lg font-black text-fg">{new Date(t.data + 'T00:00:00').getDate()}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] text-fg-muted uppercase truncate mb-0.5">{t.druzyna_nazwa}</div>
                      <div className="text-xs font-semibold text-fg truncate capitalize">{t.godzina} · {t.typ}{t.przeciwnik && ` vs ${t.przeciwnik}`}</div>
                      {t.miejsce && <div className="text-[10px] text-fg-muted truncate mt-0.5">{t.miejsce}</div>}
                    </div>
                  </Link>
                ))}
              </div>
            );
          })()}
        </div>

        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-5 shadow-xl shadow-black/40">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3Icon className="w-3.5 h-3.5 text-ok" />
            <h2 className="text-xs font-bold text-fg-soft uppercase tracking-widest">Frekwencja - {new Date().toLocaleDateString('pl-PL', { month: 'long' })}</h2>
          </div>
          {(() => {
            const procent = frekwencjaMiesiaca.total > 0
              ? Math.round((frekwencjaMiesiaca.obecni / frekwencjaMiesiaca.total) * 100)
              : null;
            return (
              <>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-5xl font-black text-fg leading-none">{procent ?? '—'}</span>
                  {procent !== null && <span className="text-2xl text-fg-faint font-bold">%</span>}
                </div>
                <div className="w-full h-3 bg-surface-0/60 rounded-full overflow-hidden mb-3 shadow-inner">
                  <div className={`h-full rounded-full transition-all ${procent === null ? 'bg-transparent' : procent >= 80 ? 'bg-gradient-to-r from-green-500 to-green-400' : procent >= 60 ? 'bg-gradient-to-r from-yellow-500 to-yellow-400' : 'bg-gradient-to-r from-red-500 to-red-400'}`} style={{ width: `${procent ?? 0}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs text-fg-muted mb-4">
                  <span><span className="text-ok font-semibold">{frekwencjaMiesiaca.obecni}</span> obecnych</span>
                  <span>{frekwencjaMiesiaca.total > 0 ? `${frekwencjaMiesiaca.total} wpisów` : 'Brak wpisów'}</span>
                </div>
                <Link href="/statystyki" className="w-full flex items-center justify-center gap-2 text-xs text-fg-soft hover:text-fg bg-overlay-1 hover:bg-overlay-2 border border-line rounded-xl py-2 transition-all">
                  <BarChart3Icon className="w-3.5 h-3.5" /> Pełne statystyki
                </Link>
              </>
            );
          })()}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-surface-0/70 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          
          {/* ZMIANA: max-w-xl zamiast max-w-lg (szersze okno) */}
          <div className="relative bg-surface-1 border border-surface-3 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden animate-fadeIn">
            
            <div className="flex justify-between items-center p-6 border-b border-surface-2 bg-surface-2/30">
               <div>
                  <h2 className="text-xl font-bold text-fg capitalize">
                    {selectedDateObj.toLocaleDateString('pl-PL', { weekday: 'long', day: '2-digit', month: 'long' })}
                  </h2>
                  <p className="text-sm text-fg-muted">Zaplanowane wydarzenia</p>
               </div>
               <button 
                 onClick={() => setIsModalOpen(false)} 
                 className="p-2.5 bg-surface-2 hover:bg-surface-3 rounded-full text-fg transition-colors"
               >
                  <X className="w-5 h-5" />
               </button>
            </div>

            {/* ZMIANA: max-h-[80vh] zamiast max-h-[65vh] (więcej miejsca w pionie) */}
            <div className="p-6 max-h-[80vh] overflow-y-auto space-y-3">
               {selectedEvents.length === 0 ? (
                  <div className="text-center text-fg-muted py-10 text-sm">
                    <CalendarIcon className="w-10 h-10 mx-auto mb-3 opacity-50" />
                    Brak wydarzeń tego dnia.
                  </div>
               ) : (
                  selectedEvents.map(t => (
                    <EventCard key={t.id} trening={t} variant="full" stats={stats[String(t.id)]} />
                  ))
               )}
            </div>

            <div className="p-5 border-t border-surface-2 bg-surface-2/30">
              <Link 
                href={`/kalendarz/nowy?data=${selectedDate}`} 
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-green-500 hover:bg-green-400 text-fg font-bold text-sm transition-colors shadow-lg shadow-green-500/20"
              >
                <Plus className="w-5 h-5" /> Dodaj wydarzenie
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}