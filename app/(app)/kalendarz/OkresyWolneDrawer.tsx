'use client';

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Palmtree, X } from 'lucide-react';

import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';
import type { DruzynaSkrot, OkresWolny } from '@/lib/okresy-wolne';
import { OkresyWolnePanel } from './OkresyWolnePanel';

/**
 * Panel zarządzania okresami wolnymi otwierany z paska miesiąca.
 *
 * Drawer jest renderowany przez `createPortal` do `document.body`, bo strona
 * kalendarza ma `overflow-hidden`, a `<main>` ma własny kontekst warstw
 * (`relative z-10`) — bez portalu dolna nawigacja (`z-40`) przykrywałaby panel,
 * a `overflow-hidden` ucinałby jego dolną część na telefonie. `z-[100]` stawia
 * go nad paskiem nawigacji i kartą instalacji PWA.
 *
 * Na telefonie panel wysuwa się od dołu jak arkusz (`items-end`, zaokrąglone
 * tylko górne rogi, wewnętrzny scroll i `pb-[var(--safe-bottom)]`), od `sm`
 * jest wyśrodkowanym oknem. Historia Androida (`useModalBack`), Escape, pułapka
 * fokusu i blokada przewijania tła pochodzą ze wspólnych hooków.
 */
export function OkresyWolneDrawer({
  otwarty,
  onZamknij,
  okresy,
  druzyny,
  aktywnaDruzynaId,
  filtrDruzyny = null,
}: {
  otwarty: boolean;
  onZamknij: () => void;
  /** Lista już przefiltrowana filtrem Planu (albo pełna przy „Wszystkie”). */
  okresy: readonly OkresWolny[];
  druzyny: readonly DruzynaSkrot[];
  aktywnaDruzynaId: string;
  /** Etykieta drużyny z filtra pod siatką (np. `2014`) albo `null`. */
  filtrDruzyny?: string | null;
}) {
  const zamontowany = useMounted();
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);

  const zamknij = useModalBack({ otwarty, onZamknij });
  useModalA11y({
    panelRef,
    fokusStartowyRef: zamknijRef,
    onZamknij: zamknij,
    aktywny: otwarty,
  });

  if (!zamontowany || !otwarty) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Zamknij okresy wolne"
        onClick={zamknij}
        className="absolute inset-0 h-full w-full cursor-default bg-surface-0/80 backdrop-blur-md"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="okresy-wolne-tytul"
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-shadow/80 sm:rounded-3xl"
      >
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-warn/15 text-warn">
            <Palmtree className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="okresy-wolne-tytul" className="text-base font-bold text-fg">
              Okresy wolne
            </h2>
            <p className="truncate text-xs text-fg-muted">
              Przerwy w treningach: wakacje, ferie, święta
            </p>
          </div>
          <button
            ref={zamknijRef}
            type="button"
            onClick={zamknij}
            aria-label="Zamknij okresy wolne"
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[calc(1rem_+_var(--safe-bottom))] sm:p-4 sm:pb-4">
          <OkresyWolnePanel
            okresy={okresy}
            druzyny={druzyny}
            aktywnaDruzynaId={aktywnaDruzynaId}
            filtrDruzyny={filtrDruzyny}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
