'use client';

import Link from 'next/link';
import { Calendar as CalendarIcon, Plus, X } from 'lucide-react';
import { EventCard } from '@/components/EventCard';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';

/**
 * Modal „wydarzenia wybranego dnia” na pulpicie desktopowym.
 * Wcześniej zaszyty na końcu `dashboardClient.tsx` razem z resztą widoku.
 *
 * Nie dostaje mapy statystyk: kafelek wydarzenia nie pokazuje już liczników
 * obecności (są w „Nadchodzące” jako plakietki fajka/krzyżyk), więc liczenie
 * frekwencji na potrzeby tego modala byłoby martwym kodem.
 */
export function ModalDnia({
  dataISO,
  wydarzenia,
  onZamknij,
}: {
  dataISO: string;
  wydarzenia: TreningZObecnoscia[];
  onZamknij: () => void;
}) {
  const data = new Date(dataISO + 'T00:00:00');

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-surface-0/70 backdrop-blur-sm"
        onClick={onZamknij}
        aria-hidden
      />

      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-surface-3 bg-surface-1 shadow-2xl animate-fadeIn">
        <div className="flex items-center justify-between border-b border-surface-2 bg-surface-2/30 p-6">
          <div>
            <h2 className="text-xl font-bold capitalize text-fg">
              {data.toLocaleDateString('pl-PL', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })}
            </h2>
            <p className="text-sm text-fg-muted">Zaplanowane wydarzenia</p>
          </div>
          <button
            onClick={onZamknij}
            aria-label="Zamknij"
            className="rounded-full bg-surface-2 p-2.5 text-fg transition-colors hover:bg-surface-3"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80vh] space-y-3 overflow-y-auto p-6">
          {wydarzenia.length === 0 ? (
            <div className="py-10 text-center text-sm text-fg-muted">
              <CalendarIcon className="mx-auto mb-3 h-10 w-10 opacity-50" />
              Brak wydarzeń tego dnia.
            </div>
          ) : (
            wydarzenia.map((trening) => (
              <EventCard key={trening.id} trening={trening} variant="full" />
            ))
          )}
        </div>

        <div className="border-t border-surface-2 bg-surface-2/30 p-5">
          <Link
            href={`/kalendarz/nowy?data=${dataISO}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-500 py-3.5 text-sm font-bold text-fg shadow-lg shadow-green-500/20 transition-colors hover:bg-green-400"
          >
            <Plus className="h-5 w-5" /> Dodaj wydarzenie
          </Link>
        </div>
      </div>
    </div>
  );
}
