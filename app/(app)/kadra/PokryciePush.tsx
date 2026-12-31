import { BellRing } from 'lucide-react';

/**
 * Pasek „Pokrycie push” nad listą zawodników.
 *
 * Mówi trenerowi, ilu rodziców w tej drużynie ma włączone powiadomienia —
 * czyli do ilu naprawdę dotrze push o odwołanych zajęciach, zmianie planu
 * i przypomnieniu dzień przed treningiem. Bez tego licznika trener nie wie,
 * że połowa drużyny nie dostaje żadnych alertów, choć włączenie to dwa
 * kliknięcia w `/rodzic/ustawienia`.
 *
 * Ten sam układ co `KontaRodzicow` (jedna linia na telefonie, dwie na
 * desktopie) — liczby wylicza serwer (`lib/pokrycie-push-dane.ts`), więc
 * komponent zostaje bez stanu i bez `'use client'`.
 */
export function PokryciePush({
  etykieta,
  procent,
}: {
  etykieta: string;
  procent: number;
}) {
  return (
    <section className="mb-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-1/80 px-3 py-2 md:mb-5 md:gap-3 md:rounded-2xl md:px-4 md:py-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-green-400/20 bg-green-500/10 md:h-9 md:w-9 md:rounded-xl">
        <BellRing className="h-3.5 w-3.5 text-ok md:h-4 md:w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Pokrycie push
          </h2>
          {procent > 0 && (
            <span className="text-[10px] font-bold tabular-nums text-fg-faint md:text-xs">
              {procent}%
            </span>
          )}
        </div>
        <p className="text-xs font-semibold leading-tight text-fg md:text-sm">
          {etykieta}
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-fg-muted md:text-xs">
          Powiadomienia o odwołanych zajęciach, zmianie planu i przypomnieniach włączają
          sami w Ustawieniach → Powiadomienia.
        </p>
      </div>
    </section>
  );
}
