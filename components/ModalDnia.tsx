'use client';

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Calendar as CalendarIcon, Plus, X } from 'lucide-react';
import { EventCard } from '@/components/EventCard';
import { formatDzienMiesiacPL } from '@/lib/dates';
import type { UsunieteWydarzenie } from '@/lib/kalendarz-usuwanie';
import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';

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
type WlasciwosciOkna = {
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
    odwolany?: boolean | null;
    powod_odwolania?: string | null;
  }[];
  onZamknij: () => void;
  /**
   * Wołane po udanym usunięciu wydarzenia (albo całej serii) z kafelka.
   * Kalendarz trenera chowa wtedy usunięte wiersze lokalnie i zamyka to okno,
   * żeby trener wrócił od razu do Planu, a toast był widoczny nad siatką.
   * Pulpit nie przekazuje tej funkcji — tam modal zamyka się sam po odświeżeniu.
   */
  onUsunieto?: (wydarzenie: UsunieteWydarzenie) => void;
};

/**
 * Okno wydarzeń trenera — ten sam wzorzec portalu co u rodzica
 * (`components/SiatkaRodzica.tsx`).
 *
 * `ModalDnia` rysuje się wewnątrz `<main className="relative z-10">`, a sidebar
 * i dolna nawigacja (`components/BottomNav.tsx`, `z-30`/`z-40`) są rodzeństwem
 * `main`. `z-[100]` okna było więc przycinane do kontekstu `z-10` i pasek
 * nawigacji wychodził nad modal — dokładnie to samo, co u rodzica na iPhonie.
 * `createPortal` przenosi okno do `document.body`, a `useMounted` pilnuje, żeby
 * nie działo się to na serwerze.
 *
 * Treść jest osobną funkcją, bo refy panelu i „Zamknij” muszą istnieć już
 * w montowaniu, w którym `useModalA11y` ustawia fokus — inaczej pierwsza klatka
 * zwraca `null` i fokus zostaje na kratce siatki.
 */
export function ModalDnia(wlasciwosci: WlasciwosciOkna) {
  const zamontowany = useMounted();
  if (!zamontowany) return null;
  return <OknoWydarzen {...wlasciwosci} />;
}

function OknoWydarzen({ dataISO, wydarzenia, onZamknij, onUsunieto }: WlasciwosciOkna) {
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);

  // Systemowy „wstecz” zamyka okno, a zamknięcie przyciskiem usuwa wpis
  // historii — bez tego Android po X wracałby o jedną stronę za daleko.
  const zamknij = useModalBack({ otwarty: true, onZamknij });

  // Escape, pułapka fokusu, blokada przewijania tła i powrót fokusu —
  // wspólne z modalem rodzica (`components/SiatkaRodzica.tsx`). Wcześniej oba
  // okna miały własne kopie tego kodu i poprawka w jednym zostawiała drugie
  // wypuszczające fokus. Szczegóły i uzasadnienie: `lib/modal-a11y.ts`.
  useModalA11y({ panelRef, fokusStartowyRef: zamknijRef, onZamknij: zamknij });

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-surface-0/70 backdrop-blur-sm"
        onClick={zamknij}
        aria-hidden
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-dnia-tytul"
        aria-describedby="modal-dnia-opis"
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface-1 shadow-2xl shadow-black/60 animate-fadeIn"
      >
        <div className="flex items-center justify-between border-b border-surface-2 bg-surface-2/30 p-6">
          <div>
            <h2 id="modal-dnia-tytul" className="text-xl font-bold text-fg">
              {formatDzienMiesiacPL(dataISO)}
            </h2>
            <p id="modal-dnia-opis" className="text-sm text-fg-muted">
              Zaplanowane wydarzenia
            </p>
          </div>
          <button
            ref={zamknijRef}
            onClick={zamknij}
            aria-label="Zamknij okno wydarzeń"
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-surface-2 text-fg transition-colors hover:bg-surface-3"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[80vh] space-y-3 overflow-y-auto p-6">
          {wydarzenia.length === 0 ? (
            <div className="py-10 text-center text-sm text-fg-muted">
              <CalendarIcon className="mx-auto mb-3 h-10 w-10 opacity-50" aria-hidden="true" />
              Brak wydarzeń tego dnia.
            </div>
          ) : (
            wydarzenia.map((trening) => (
              <EventCard
                key={trening.id}
                trening={trening}
                variant="full"
                onUsunieto={onUsunieto}
              />
            ))
          )}
        </div>

        <div className="border-t border-surface-2 bg-surface-2/30 p-5 pb-[calc(1.5rem_+_var(--safe-bottom))]">
          <Link
            href={`/kalendarz/nowy?data=${dataISO}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-500 py-3.5 text-sm font-bold text-fg shadow-lg shadow-green-500/20 transition-colors hover:bg-green-400"
          >
            <Plus className="h-5 w-5" aria-hidden="true" /> Dodaj wydarzenie
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
