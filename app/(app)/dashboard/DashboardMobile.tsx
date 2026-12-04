import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Calendar as CalendarIcon,
  Trophy,
  Flame,
  Target,
  BarChart3,
  Users,
  CheckCircle2,
  ClipboardCheck,
  CalendarDays,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import { toISO } from '@/lib/dates';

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

function getKolorBorder(kolor: string | null | undefined): string {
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
}

function iconTyp(typ: string) {
  if (typ === 'mecz') return Trophy;
  if (typ === 'sparing') return Flame;
  if (typ === 'turniej') return Target;
  return CalendarIcon;
}

function formatLiczbeWydarzen(liczba: number) {
  const ostatnieDwie = liczba % 100;
  if (liczba === 1) return 'wydarzenie';
  if (liczba % 10 >= 2 && liczba % 10 <= 4 && (ostatnieDwie < 12 || ostatnieDwie > 14)) {
    return 'wydarzenia';
  }
  return 'wydarzeń';
}

export function DashboardMobile({
  dniISO,
  poniedzialekISO,
  niedzielaISO,
  prevWeek,
  nextWeek,
  jestWTygodniu,
  dzisISO,
  godzinaTeraz,
  eventMap,
  stats,
  frekwencjaMiesiaca,
  attendanceToCheck,
}: {
  dniISO: string[];
  poniedzialekISO: string;
  niedzielaISO: string;
  prevWeek: string;
  nextWeek: string;
  jestWTygodniu: boolean;
  dzisISO: string;
  godzinaTeraz: string;
  eventMap: Record<string, TreningZObecnoscia[]>;
  stats: StatsMap;
  frekwencjaMiesiaca: { obecni: number; total: number };
  attendanceToCheck: AttendanceToCheck[];
}) {
  const dni = dniISO.map((iso) => new Date(iso + 'T00:00:00'));
  const dzisiajEvents = [...(eventMap[dzisISO] ?? [])].sort((a, b) =>
    a.godzina.localeCompare(b.godzina),
  );

  const allEvents = Object.values(eventMap).flat();
  const najblizszeWydarzenie = allEvents
    .filter((t) =>
      t.data > dzisISO ||
      (t.data === dzisISO && t.godzina.slice(0, 5) >= godzinaTeraz),
    )
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))[0];

  // Najbliższe wydarzenia poza tym tygodniem
  const nadchodzace = allEvents
    .filter((t) => t.data > niedzielaISO)
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, 3);

  const procent =
    frekwencjaMiesiaca.total > 0
      ? Math.round((frekwencjaMiesiaca.obecni / frekwencjaMiesiaca.total) * 100)
      : null;

  const pn = new Date(poniedzialekISO + 'T00:00:00');
  const nd = new Date(niedzielaISO + 'T00:00:00');

  return (
    <div className="pb-28">
      {attendanceToCheck.length > 0 && (
        <section
          aria-label="Obecność do sprawdzenia"
          className="mb-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4"
        >
          <div className="flex items-start gap-3">
            <ClipboardCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-amber-100">
                Obecność do sprawdzenia
              </h2>
              <p className="mt-1 text-xs text-amber-100/70">
                Po terminie bez wpisów obecności: {attendanceToCheck.length}.
              </p>
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            {attendanceToCheck.map((event) => (
              <Link
                key={event.id}
                href={`/kalendarz/${event.id}/obecnosc`}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/40 px-3 py-2.5 text-xs text-white/90 active:bg-slate-900"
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
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-amber-300" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {jestWTygodniu && (
        <section
          aria-label="Podsumowanie dnia"
          className="mb-4 rounded-2xl border border-slate-700/70 bg-slate-900/80 p-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-500/10 text-green-400">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <h2 className="text-sm font-bold capitalize text-white">
                  Dzisiaj · {new Date(dzisISO + 'T00:00:00').toLocaleDateString('pl-PL', {
                    day: 'numeric',
                    month: 'long',
                  })}
                </h2>
                <span className="text-xs text-white/50">
                  {dzisiajEvents.length} {formatLiczbeWydarzen(dzisiajEvents.length)}
                </span>
              </div>

              {dzisiajEvents.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {dzisiajEvents.map((wydarzenie) => (
                    <Link
                      key={wydarzenie.id}
                      href={`/kalendarz/${wydarzenie.id}/obecnosc`}
                      className="block rounded-xl border border-white/5 bg-slate-950/50 p-3 active:bg-slate-800"
                    >
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold capitalize text-white">
                            {wydarzenie.godzina.slice(0, 5)} · {wydarzenie.typ}
                            {wydarzenie.przeciwnik && ` vs ${wydarzenie.przeciwnik}`}
                          </p>
                          {wydarzenie.druzyna_nazwa && (
                            <p className="truncate text-xs text-white/50">
                              {wydarzenie.druzyna_nazwa}
                            </p>
                          )}
                        </div>
                        <span className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-green-500/10 px-2 py-1.5 text-[10px] font-bold text-green-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Obecność
                        </span>
                      </div>
                      {wydarzenie.miejsce && (
                        <p className="mt-1 flex items-center gap-1 truncate text-xs text-white/60">
                          <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-red-400" />
                          {wydarzenie.miejsce}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              ) : najblizszeWydarzenie ? (
                <div className="mt-3 rounded-xl border border-white/5 bg-slate-950/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold capitalize text-white">
                        {najblizszeWydarzenie.typ}
                        {najblizszeWydarzenie.przeciwnik && ` vs ${najblizszeWydarzenie.przeciwnik}`}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-white/60">
                        <Clock className="h-3.5 w-3.5 flex-shrink-0 text-blue-400" />
                        {new Date(najblizszeWydarzenie.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}
                        {' · '}
                        {najblizszeWydarzenie.godzina.slice(0, 5)}
                      </p>
                    </div>
                    <Link
                      href={`/kalendarz/${najblizszeWydarzenie.id}/obecnosc`}
                      className="flex flex-shrink-0 items-center gap-1 rounded-lg bg-green-500/10 px-2.5 py-2 text-xs font-bold text-green-300"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Obecność
                    </Link>
                  </div>
                  {najblizszeWydarzenie.miejsce && (
                    <p className="mt-1 flex items-center gap-1 truncate text-xs text-white/60">
                      <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-red-400" />
                      {najblizszeWydarzenie.miejsce}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-sm text-white/50">Brak wydarzeń w najbliższym planie.</p>
                  <Link
                    href="/kalendarz"
                    className="flex flex-shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2.5 py-2 text-xs font-bold text-white/70"
                  >
                    Kalendarz
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── NAWIGACJA TYGODNIA ── */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <Link
          href={`/dashboard?w=${prevWeek}`}
          aria-label="Poprzedni tydzień"
          className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-white/70 active:bg-slate-700"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>

        <div className="flex-1 text-center">
          <div className="text-sm font-bold text-white leading-tight">
            {pn.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
            {' — '}
            {nd.toLocaleDateString('pl-PL', { day: '2-digit', month: 'short' })}
          </div>
          {jestWTygodniu ? (
            <div className="text-[10px] text-green-400 font-bold uppercase tracking-widest mt-0.5">
              Bieżący tydzień
            </div>
          ) : (
            <Link
              href="/dashboard"
              className="text-[11px] text-green-400 font-semibold"
            >
              Wróć do bieżącego
            </Link>
          )}
        </div>

        <Link
          href={`/dashboard?w=${nextWeek}`}
          aria-label="Następny tydzień"
          className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-white/70 active:bg-slate-700"
        >
          <ChevronRight className="w-5 h-5" />
        </Link>
      </div>

      {/* ── LISTA 7 DNI ── */}
      <div className="space-y-2 mb-4">
        {dni.map((d) => {
          const iso = toISO(d);
          const events = (eventMap[iso] ?? []).sort((a, b) =>
            a.godzina.localeCompare(b.godzina),
          );
          const isToday = iso === dzisISO;
          const isPast = iso < dzisISO && !isToday;

          return (
            <div
              key={iso}
              className={`rounded-2xl border ${
                isToday
                  ? 'bg-slate-900/90 border-green-500/40'
                  : 'bg-slate-900/50 border-white/10'
              }`}
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <div
                  className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center flex-shrink-0 ${
                    isToday
                      ? 'bg-green-500 text-white shadow-lg shadow-green-500/40'
                      : isPast
                      ? 'bg-slate-800/60 text-slate-500'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  <span className="text-[9px] font-bold uppercase leading-none tracking-wider">
                    {d.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', '')}
                  </span>
                  <span className="text-base font-black leading-none mt-1 tabular-nums">
                    {d.getDate()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  {isToday && (
                    <div className="text-[10px] font-bold text-green-400 uppercase tracking-widest">
                      Dziś
                    </div>
                  )}
                  <div
                    className={`text-sm ${
                      isPast ? 'text-slate-500' : 'text-slate-300'
                    }`}
                  >
                    {events.length === 0
                      ? 'wolne'
                      : `${events.length} ${
                          events.length === 1 ? 'wydarzenie' : 'wydarzenia'
                        }`}
                  </div>
                </div>
              </div>

              {events.length > 0 && (
                <div className="px-2 pb-2 space-y-1">
                  {events.map((t) => {
                    const Icon = iconTyp(t.typ);
                    return (
                      <Link
                        key={t.id}
                        href={`/kalendarz/${t.id}/obecnosc`}
                        className={`flex items-center gap-3 p-3 rounded-xl bg-slate-950/60 active:bg-slate-800 border-l-4 ${getKolorBorder(
                          t.druzyna_kolor,
                        )}`}
                      >
                        <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-white capitalize truncate">
                            {t.typ}
                            {t.przeciwnik ? ` vs ${t.przeciwnik}` : ''}
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {t.godzina}
                            {t.miejsce ? ` · ${t.miejsce}` : ''}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── FREKWENCJA MIESIĄCA ── */}
      <Link
        href="/statystyki"
        className="block rounded-2xl bg-slate-900/70 border border-white/10 p-4 mb-4 active:bg-slate-800"
      >
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="w-4 h-4 text-green-400" />
          <span className="text-xs font-bold text-white/70 uppercase tracking-widest">
            Frekwencja · {new Date().toLocaleDateString('pl-PL', { month: 'long' })}
          </span>
        </div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="text-4xl font-black text-white leading-none tabular-nums">
            {procent ?? '—'}
          </span>
          {procent !== null && (
            <span className="text-xl text-white/40 font-bold">%</span>
          )}
          <span className="ml-auto text-xs text-slate-400">
            {frekwencjaMiesiaca.total > 0
              ? `${frekwencjaMiesiaca.obecni} / ${frekwencjaMiesiaca.total}`
              : 'Brak wpisów'}
          </span>
        </div>
        <div className="w-full h-2 bg-slate-950/60 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${
              procent === null
                ? 'bg-transparent'
                : procent >= 80
                ? 'bg-gradient-to-r from-green-500 to-green-400'
                : procent >= 60
                ? 'bg-gradient-to-r from-yellow-500 to-yellow-400'
                : 'bg-gradient-to-r from-red-500 to-red-400'
            }`}
            style={{ width: `${procent ?? 0}%` }}
          />
        </div>
      </Link>

      {/* ── NADCHODZĄCE (poza tygodniem) ── */}
      {nadchodzace.length > 0 && (
        <section className="mb-4">
          <div className="flex items-center gap-2 mb-2 px-1">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-xs font-bold text-white/70 uppercase tracking-widest">
              Nadchodzące
            </span>
          </div>
          <div className="space-y-1.5">
            {nadchodzace.map((t) => {
              const d = new Date(t.data + 'T00:00:00');
              const Icon = iconTyp(t.typ);
              return (
                <Link
                  key={t.id}
                  href={`/kalendarz/${t.id}/obecnosc`}
                  className={`flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border-l-4 ${getKolorBorder(
                    t.druzyna_kolor,
                  )} active:bg-slate-800`}
                >
                  <div className="w-10 h-10 rounded-lg bg-slate-800 flex flex-col items-center justify-center text-white flex-shrink-0">
                    <span className="text-[9px] font-bold leading-none mb-0.5">
                      {String(d.getMonth() + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-black leading-none">
                      {d.getDate()}
                    </span>
                  </div>
                  <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white capitalize truncate">
                      {t.typ}
                      {t.przeciwnik ? ` vs ${t.przeciwnik}` : ''}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {t.godzina}
                      {t.miejsce ? ` · ${t.miejsce}` : ''}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── SZYBKIE AKCJE ── */}
      <section className="grid grid-cols-2 gap-2">
        <Link
          href="/kadra"
          className="flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 border border-white/10 text-white font-semibold text-sm active:bg-slate-700"
        >
          <Users className="w-4 h-4" />
          Kadra
        </Link>
        <Link
          href="/statystyki"
          className="flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 border border-white/10 text-white font-semibold text-sm active:bg-slate-700"
        >
          <BarChart3 className="w-4 h-4" />
          Statystyki
        </Link>
      </section>

      {/* ── FAB ── */}
      <Link
        href="/kalendarz/nowy"
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-24 right-5 z-40 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center text-white shadow-2xl shadow-green-500/50 active:scale-95"
      >
        <Plus className="w-6 h-6" strokeWidth={3} />
      </Link>
    </div>
  );
}