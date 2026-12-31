'use client';

import Link from 'next/link';
import { Trophy } from 'lucide-react';

import { formaLiczby } from '@/lib/odmiana';
import type { WpisTop3 } from '@/lib/statystyki-obliczenia';

/**
 * Podium najlepszej frekwencji (TOP 3) — te same miejsca i medale pokazujemy
 * na ekranie `/statystyki` i w raporcie PDF. Zawodnicy bez wpisu w okresie nie
 * trafiają tutaj w ogóle (patrz `wybierzTop3` w `lib/statystyki-obliczenia`).
 */
export function PodiumTop3({
  top3,
  tytul = 'Najlepsza frekwencja — TOP 3',
  podtytul,
  pokazDruzyna = false,
}: {
  top3: readonly WpisTop3[];
  tytul?: string;
  podtytul?: string;
  pokazDruzyna?: boolean;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-md">
      <div className="mb-1 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-warn" strokeWidth={2.5} aria-hidden />
        <h3 className="text-xs font-bold uppercase tracking-widest text-fg/80 md:text-sm">
          {tytul}
        </h3>
      </div>
      {podtytul && <p className="mb-3 text-xs text-fg-muted">{podtytul}</p>}

      {top3.length === 0 ? (
        <div className="py-6 text-center text-sm text-fg-faint">Brak danych w tym okresie</div>
      ) : (
        <ol className="space-y-2" data-testid="statystyki-top3">
          {top3.map((wpis) => (
            <li
              key={wpis.id}
              className="flex items-center gap-2.5 rounded-xl border border-line bg-overlay-1 px-2.5 py-2"
            >
              <span
                className="w-8 flex-shrink-0 text-center text-xl leading-none"
                aria-hidden="true"
              >
                {wpis.medal}
              </span>
              <Link
                href={`/zawodnicy/${wpis.id}`}
                className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
              >
                <span className="truncate text-sm font-semibold text-fg">
                  {wpis.miejsce}. {wpis.imie} {wpis.nazwisko}
                </span>
                <span className="truncate text-[11px] text-fg-muted">
                  {wpis.obecnosci} z {wpis.wpisy}{' '}
                  {formaLiczby(wpis.wpisy, 'wpisu', 'wpisów', 'wpisów')}
                  {pokazDruzyna && wpis.druzynaNazwa ? ` · ${wpis.druzynaNazwa}` : ''}
                </span>
              </Link>
              <span className="flex-shrink-0 text-base font-black tabular-nums text-ok">
                {wpis.procent}%
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
