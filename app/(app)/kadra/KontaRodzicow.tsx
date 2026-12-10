import Link from 'next/link';
import { Users } from 'lucide-react';

/**
 * Kompaktowy pasek „Konta rodziców” nad listą zawodników.
 *
 * Wcześniej był to kafel pokrycia push („8 z 15 rodziców ma powiadomienia”),
 * ale push o deklaracji dostaje wyłącznie kadra — rodzic nie ma nawet
 * przełącznika w `/rodzic/ustawienia`. Licznik pokazywał więc zawsze zero
 * i sugerował akcję, której nie da się wykonać. Teraz kafel mówi o tym, co
 * naprawdę blokuje deklaracje: bez konta rodzic nie zgłosi obecności.
 *
 * Wariant mobilny to jedna linia z ikoną i dwa krótkie teksty — kafel nie może
 * spychać listy pod ekran (wcześniej zajmował ~150 px). Liczby wylicza serwer
 * (`lib/konta-rodzicow.ts`), bo kadra już czyta `zawodnik_opiekunowie`
 * dla znacznika przy nazwisku; komponent zostaje bez stanu i bez `'use client'`.
 */
export function KontaRodzicow({
  etykieta,
  procent,
}: {
  etykieta: string;
  procent: number;
}) {
  return (
    <section className="mb-2.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-1/80 px-3 py-2 md:mb-5 md:gap-3 md:rounded-2xl md:px-4 md:py-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-green-400/20 bg-green-500/10 md:h-9 md:w-9 md:rounded-xl">
        <Users className="h-3.5 w-3.5 text-ok md:h-4 md:w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Konta rodziców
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
          Zaproś ich z karty zawodnika, żeby mogli zgłaszać obecność.{' '}
          <Link
            href="/instalacja"
            className="font-semibold text-ok-strong hover:underline"
          >
            Instrukcja instalacji
          </Link>
        </p>
      </div>
    </section>
  );
}
