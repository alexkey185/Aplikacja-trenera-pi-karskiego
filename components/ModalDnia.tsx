'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Calendar as CalendarIcon, Plus, X } from 'lucide-react';
import { EventCard } from '@/components/EventCard';

/**
 * Modal „wydarzenia wybranego dnia”.
 *
 * Wcześniej żył w `app/(app)/dashboard/desktop/` i otwierał się tylko na
 * pulpicie (klik w dzień siatki tygodnia). Ten sam modal otwiera teraz
 * kalendarz po kliknięciu wydarzenia w panelu dnia — trener dostaje w nim to
 * samo, co na pulpicie: edycję, usunięcie i przejście do obecności, bez
 * zgadywania, w który wiersz trzeba trafić.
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
  /** Minimalny zestaw pól, którego potrzebuje `EventCard` — pasuje i pulpit, i kalendarz. */
  wydarzenia: readonly {
    id: number;
    godzina: string;
    typ: string;
    przeciwnik?: string | null;
    miejsce?: string | null;
    is_home?: boolean | null;
    cykl_id?: string | null;
    wynik_gospodarzy?: number | null;
    wynik_gosci?: number | null;
    druzyna_nazwa?: string | null;
    druzyna_kolor?: string | null;
  }[];
  onZamknij: () => void;
}) {
  const data = new Date(dataISO + 'T00:00:00');

  // Escape zamyka modal — tak samo jak klik w tło. Bez tego trener na telefonie
  // musiał trafić w krzyżyk, a na klawiaturze nie było żadnej drogi wyjścia.
  useEffect(() => {
    const naKlawisz = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === 'Escape') onZamknij();
    };

    document.addEventListener('keydown', naKlawisz);
    return () => document.removeEventListener('keydown', naKlawisz);
  }, [onZamknij]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-surface-0/70 backdrop-blur-sm"
        onClick={onZamknij}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Zaplanowane wydarzenia"
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-surface-3 bg-surface-1 shadow-2xl animate-fadeIn"
      >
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
