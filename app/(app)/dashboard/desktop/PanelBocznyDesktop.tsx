'use client';

import Link from 'next/link';
import { BarChart3 as BarChart3Icon, Clock } from 'lucide-react';
import {
  formatTypWydarzenia,
  getKolorBadge,
  getKolorBorder,
  getKolorDruzyny,
  kolorPaskaFrekwencji,
  obliczProcentFrekwencji,
  wybierzNadchodzace,
} from '@/lib/dashboard-prezentacja';
import { LicznikiWydarzenia } from '@/components/dashboard/LicznikiObecnosci';
import { LicznikDeklaracji } from '@/components/LicznikDeklaracji';
import { isEventStartPassed } from '@/lib/dates';
import type { DruzynaPulpitu, StatsMap, TreningZObecnoscia } from '@/lib/dashboard-types';
import type { PodsumowanieDeklaracji } from '@/lib/deklaracje';

/** Czy rodzice odpowiedzieli już na to wydarzenie (wtedy pokazujemy licznik). */
function maDeklaracje(podsumowanie?: PodsumowanieDeklaracji): boolean {
  return (podsumowanie?.obecni ?? 0) + (podsumowanie?.nieobecni ?? 0) > 0;
}

/**
 * Prawa kolumna pulpitu desktopowego: „Nadchodzące” i karta frekwencji.
 *
 * Karta frekwencji dotyczy WYŁĄCZNIE aktywnej drużyny (selektor w nagłówku ma
 * zmieniać statystyki), więc podpisujemy ją nazwą drużyny w jej kolorze.
 * „Nadchodzące” pokazuje wydarzenia wszystkich drużyn klubu — każda karta ma
 * pasek i kropkę w kolorze swojej drużyny oraz plakietki frekwencji (fajka =
 * obecni, krzyżyk = nieobecni). Plakietki znikają, gdy wydarzenie nie ma
 * jeszcze żadnej deklaracji — „0/0” sugerowałoby, że frekwencja jest zerowa.
 *
 * Tutaj też trafiły deklaracje rodziców („1 nieobecny”), odkąd karta powitania
 * przestała dublować listę dzisiejszych wydarzeń. Pokazujemy je tylko wtedy,
 * gdy ktoś odpowiedział — „Brak deklaracji rodziców” przy każdym wierszu byłby
 * szumem, a trener i tak widzi, że plakietek frekwencji jeszcze nie ma.
 * Odpowiedzi rodziców mają etykietę „Deklaracje:”, bo obok stoi pigułka
 * z listy obecności („✕ 2”) i bez podpisu dwa różne liczniki nieobecnych
 * wyglądały jak błąd zliczania.
 */
export function PanelBocznyDesktop({
  eventMap,
  stats,
  dzisISO,
  frekwencjaMiesiaca,
  druzyna = null,
  deklaracje = {},
  grafikWszystkichDruzyn = false,
}: {
  eventMap: Record<string, TreningZObecnoscia[]>;
  /** Liczniki obecnych/nieobecnych per wydarzenie — plakietki w każdym wierszu. */
  stats: StatsMap;
  dzisISO: string;
  frekwencjaMiesiaca: { obecni: number; total: number };
  druzyna?: DruzynaPulpitu | null;
  /** Odpowiedzi rodziców per wydarzenie — „Deklaracje: 3 obecnych · 1 nieobecny”. */
  deklaracje?: Record<number, PodsumowanieDeklaracji>;
  /** Lista pokazuje wydarzenia wszystkich drużyn trenera, nie tylko aktywnej. */
  grafikWszystkichDruzyn?: boolean;
}) {
  // Liczy się także dzisiejszy dzień — „Nadchodzące” to najbliższe zajęcia,
  // a lista jest teraz jedynym miejscem na pulpicie, gdzie widać ich licznik
  // deklaracji (karta powitania nie dubluje już dzisiejszych wydarzeń).
  // Zajęcia, które już się rozpoczęły, odpadają — inaczej poranne treningi
  // spychałyby wieczorny mecz z trzech widocznych miejsc.
  const teraz = new Date();
  const nadchodzace = wybierzNadchodzace(
    Object.values(eventMap)
      .flat()
      .filter((wydarzenie) => !isEventStartPassed(wydarzenie.data, wydarzenie.godzina, teraz)),
    dzisISO,
  );
  const procent = obliczProcentFrekwencji(frekwencjaMiesiaca);

  return (
    <div className="grid animate-fadeIn grid-cols-1 gap-4 md:grid-cols-2">
      <div className="hidden rounded-3xl border border-surface-2 bg-surface-1/90 p-5 shadow-xl shadow-black/40 md:block">
        <div className="mb-4 flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-info" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Nadchodzące</h2>
          {grafikWszystkichDruzyn && (
            <span className="ml-auto rounded-md border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold text-fg-faint">
              wszystkie drużyny
            </span>
          )}
        </div>
        {nadchodzace.length === 0 ? (
          <div className="py-6 text-center text-sm text-fg-faint">Brak</div>
        ) : (
          <div className="space-y-2">
            {nadchodzace.map((trening) => (
              <Link
                key={trening.id}
                href={`/kalendarz/${trening.id}/obecnosc`}
                className={`flex items-center gap-3 rounded-xl border-l-4 bg-overlay-1 p-3 transition-all hover:bg-overlay-2 ${getKolorBorder(
                  trening.druzyna_kolor,
                )}`}
              >
                <div className="w-10 flex-shrink-0 text-center">
                  <div className="text-[10px] font-bold uppercase text-fg-faint">
                    {new Date(trening.data + 'T00:00:00').toLocaleDateString('pl-PL', {
                      month: 'short',
                    })}
                  </div>
                  <div className="text-lg font-black text-fg">
                    {new Date(trening.data + 'T00:00:00').getDate()}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px] uppercase text-fg-muted">
                    <span
                      aria-hidden
                      className={`h-2 w-2 flex-shrink-0 rounded-full ${getKolorDruzyny(
                        trening.druzyna_kolor,
                      )}`}
                    />
                    <span className="truncate">{trening.druzyna_nazwa}</span>
                  </div>
                  <div className="truncate text-xs font-semibold text-fg">
                    {trening.godzina} · {formatTypWydarzenia(trening.typ)}
                    {trening.przeciwnik && ` vs. ${trening.przeciwnik}`}
                  </div>
                  {trening.miejsce && (
                    <div className="mt-0.5 truncate text-[10px] text-fg-muted">{trening.miejsce}</div>
                  )}
                  {maDeklaracje(deklaracje[trening.id]) && (
                    <div className="mt-1">
                      <LicznikDeklaracji
                        podsumowanie={deklaracje[trening.id]}
                        rozmiar="xs"
                        zEtykieta
                      />
                    </div>
                  )}
                </div>
                <LicznikiWydarzenia stats={stats} id={trening.id} />
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-surface-2 bg-surface-1/90 p-5 shadow-xl shadow-black/40">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <BarChart3Icon className="h-3.5 w-3.5 text-ok" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
            Frekwencja - {new Date().toLocaleDateString('pl-PL', { month: 'long' })}
          </h2>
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
          <span className="text-5xl font-black leading-none text-fg">{procent ?? '—'}</span>
          {procent !== null && <span className="text-2xl font-bold text-fg-faint">%</span>}
        </div>
        <div className="mb-3 h-3 w-full overflow-hidden rounded-full bg-surface-0/60 shadow-inner">
          <div
            className={`h-full rounded-full transition-all ${kolorPaskaFrekwencji(procent)}`}
            style={{ width: `${procent ?? 0}%` }}
          />
        </div>
        <div className="mb-4 flex items-center justify-between text-xs text-fg-muted">
          <span>
            <span className="font-semibold text-ok">{frekwencjaMiesiaca.obecni}</span> obecnych
          </span>
          <span>
            {frekwencjaMiesiaca.total > 0 ? `${frekwencjaMiesiaca.total} wpisów` : 'Brak wpisów'}
          </span>
        </div>
        <Link
          href="/statystyki"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-overlay-1 py-2 text-xs text-fg-soft transition-all hover:bg-overlay-2 hover:text-fg"
        >
          <BarChart3Icon className="h-3.5 w-3.5" /> Pełne statystyki
        </Link>
      </div>
    </div>
  );
}
