import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trophy,
  Flame,
  Target,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { addDays, toISO, getMonday } from '@/lib/dates';
import type { TreningZFrekwencja } from './KalendarzClient';

const TZ = 'Europe/Warsaw';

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

export function KalendarzMobile({
  initialTreningi,
  currentMonday,
}: {
  initialTreningi: TreningZFrekwencja[];
  currentMonday: string;
}) {
  const dzisStr = toISO(new Date());
  const monday = new Date(currentMonday + 'T00:00:00');
  const thisMonday = toISO(getMonday(new Date()));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const iso = toISO(d);
    const events = initialTreningi
      .filter((t) => t.data.split('T')[0] === iso)
      .sort((a, b) => a.godzina.localeCompare(b.godzina));
    return {
      iso,
      date: d,
      label: d.toLocaleDateString('pl-PL', {
        weekday: 'short',
        timeZone: TZ,
      }),
      dayNum: d.getDate(),
      isToday: iso === dzisStr,
      isPast: iso < dzisStr,
      events,
    };
  });

  const prevMonday = toISO(addDays(monday, -7));
  const nextMonday = toISO(addDays(monday, 7));

  const todayEvents = days.find((d) => d.isToday)?.events ?? [];

  return (
    <div className="pb-28">
      {/* Nawigacja tygodniami — Linki (bez JS) */}
      <div className="flex items-center justify-between gap-3 mb-4 px-1">
        <Link
          href={`?w=${prevMonday}`}
          aria-label="Poprzedni tydzień"
          className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-white/70 active:bg-slate-700"
        >
          <ChevronLeft className="w-5 h-5" />
        </Link>

        <div className="flex-1 text-center">
          <div className="text-base font-bold text-white leading-tight">
            {monday.toLocaleDateString('pl-PL', {
              day: '2-digit',
              month: 'short',
              timeZone: TZ,
            })}
            {' — '}
            {addDays(monday, 6).toLocaleDateString('pl-PL', {
              day: '2-digit',
              month: 'short',
              timeZone: TZ,
            })}
          </div>
          {currentMonday !== thisMonday && (
            <Link
              href={`?w=${thisMonday}`}
              className="text-xs text-green-400 font-semibold"
            >
              Wróć do tego tygodnia
            </Link>
          )}
        </div>

        <Link
          href={`?w=${nextMonday}`}
          aria-label="Następny tydzień"
          className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-white/70 active:bg-slate-700"
        >
          <ChevronRight className="w-5 h-5" />
        </Link>
      </div>

      {/* Sekcja "Dziś" — na górze, zawsze widoczna */}
      {todayEvents.length > 0 && (
        <section className="mb-5 rounded-2xl bg-green-500/10 border border-green-500/30 p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <span className="text-[11px] font-bold text-green-400 uppercase tracking-widest">
              Dziś
            </span>
          </div>
          <div className="space-y-1">
            {todayEvents.map((t) => {
              const Icon = iconTyp(t.typ);
              return (
                <Link
                  key={t.id}
                  href={`/kalendarz/${t.id}/obecnosc`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/70 border border-green-500/20 active:bg-slate-800"
                >
                  <div className="w-10 h-10 rounded-xl bg-green-500/15 border border-green-500/30 flex items-center justify-center text-green-400 flex-shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-white capitalize truncate">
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

      {/* Tydzień — 7 dni */}
      <div className="space-y-2">
        {days.map((day) => {
          const isToday = day.isToday;
          const isPast = day.isPast && !isToday;
          return (
            <div
              key={day.iso}
              className={`rounded-2xl border ${
                isToday
                  ? 'bg-slate-900/90 border-green-500/40'
                  : 'bg-slate-900/50 border-white/10'
              }`}
            >
              {/* Nagłówek dnia */}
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
                    {day.label.replace('.', '')}
                  </span>
                  <span className="text-base font-black leading-none mt-1 tabular-nums">
                    {day.dayNum}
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
                    {day.events.length === 0
                      ? 'wolne'
                      : `${day.events.length} ${
                          day.events.length === 1
                            ? 'wydarzenie'
                            : 'wydarzenia'
                        }`}
                  </div>
                </div>
              </div>

              {/* Wydarzenia dnia */}
              {day.events.length > 0 && (
                <div className="px-2 pb-2 space-y-1">
                  {day.events.map((t) => {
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

      {/* FAB — dodaj wydarzenie */}
      <Link
        href={`/kalendarz/nowy?data=${dzisStr}`}
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-24 right-5 z-40 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center text-white shadow-2xl shadow-green-500/50 active:scale-95"
      >
        <Plus className="w-6 h-6" strokeWidth={3} />
      </Link>
    </div>
  );
}