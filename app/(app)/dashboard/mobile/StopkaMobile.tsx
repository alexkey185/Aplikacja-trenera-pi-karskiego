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
import { PigulkaFrekwencji } from '@/components/dashboard/PigulkaFrekwencji';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { DruzynaPulpitu, TreningZObecnoscia } from '@/lib/dashboard-types';
import { linkObecnosci } from '@/lib/obecnosc-powrot';

/**
 * Dolna część pulpitu mobilnego: karta frekwencji, nadchodzące wydarzenia,
 * szybkie akcje i przycisk dodawania wydarzenia (FAB).
 *
 * Frekwencja dotyczy aktywnej drużyny, więc karta podpisuje się jej nazwą
 * w kolorze drużyny — po przełączeniu drużyny w nagłówku widać, czyje to
 * statystyki.
 *
 * W „Nadchodzące” wiersz pokazuje przy wydarzeniu JEDNĄ pigułkę frekwencji:
 * odpowiedzi rodziców i wpisy trenera scalone per zawodnik (`scalFrekwencje`).
 * Wcześniej stały tu dwie plakietki — deklaracje pod opisem i frekwencja po
 * prawej — więc ten sam nieobecny liczył się dwa razy i liczby się nie
 * zgadzały.
 */
export function StopkaMobile({
  frekwencjaMiesiaca,
  nadchodzace,
  pigulki = {},
  druzyna = null,
  grafikWszystkichDruzyn = false,
}: {
  frekwencjaMiesiaca: { obecni: number; total: number };
  nadchodzace: TreningZObecnoscia[];
  /** Pigułki frekwencji per wydarzenie — deklaracje rodziców + wpisy trenera. */
  pigulki?: Record<number, PodsumowanieFrekwencji>;
  druzyna?: DruzynaPulpitu | null;
  /** „Nadchodzące” pokazują wydarzenia wszystkich drużyn trenera. */
  grafikWszystkichDruzyn?: boolean;
}) {
  const procent = obliczProcentFrekwencji(frekwencjaMiesiaca);

  return (
    <>
      <Link
        href="/statystyki"
        className="mb-3 block rounded-2xl border border-line bg-surface-1/70 p-3.5 active:bg-surface-2"
      >
        <div className="mb-2 flex flex-wrap items-center gap-2">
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
        <section className="mb-3">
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
                  href={linkObecnosci(trening.id, 'pulpit')}
                  className={`flex items-center gap-2.5 rounded-xl border-l-4 bg-surface-1/70 p-2.5 active:bg-surface-2 ${getKolorBorder(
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
                    {/* Rocznik przy godzinie, nie przy tytule: tytuł
                        z rywalami („Mecz vs. Górnik Zabrze”) łamał się
                        przedwcześnie, bo o szerokość walczyły z nim plakietka
                        i pigułka frekwencji. */}
                    <div className="truncate text-sm font-semibold text-fg">
                      {formatTypWydarzenia(trening.typ)}
                      {trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted">
                      <span className="flex-shrink-0 tabular-nums">{trening.godzina}</span>
                      {etykieta && (
                        <span
                          className={`flex-shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${getKolorBadge(
                            trening.druzyna_kolor,
                          )}`}
                        >
                          {etykieta}
                        </span>
                      )}
                      {trening.miejsce && <span className="truncate">· {trening.miejsce}</span>}
                    </div>
                  </div>
                  <PigulkaFrekwencji podsumowanie={pigulki[trening.id]} />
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
          Dane
        </Link>
      </section>

      {/* FAB szybkiego dodawania wydarzenia: 56 px, tuż nad pływającą kapsułą
          nawigacji (`bottom` = 8 px + safe area + 72 px, czyli ~10 px zapasu). */}
      <Link
        href="/kalendarz/nowy"
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-ok/40 bg-ok/60 backdrop-blur-md text-fg shadow-lg shadow-ok/25 ring-1 ring-inset ring-fg/20 transition-all hover:bg-ok/80 active:bg-ok/90 active:scale-95"
      >
        <Plus className="h-6 w-6 opacity-100" strokeWidth={2.5} />
      </Link>
    </>
  );
}
