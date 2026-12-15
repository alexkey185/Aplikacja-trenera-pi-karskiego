'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, Plus, X } from 'lucide-react';

import { NowyTreningForm } from '@/app/(app)/kalendarz/nowy/NowyTreningForm';
import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';

export function NewEventFAB({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const panelRef = useRef<HTMLElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);
  const zamknij = useModalBack({ otwarty: open, onZamknij: () => setOpen(false) });

  useModalA11y({
    panelRef,
    fokusStartowyRef: zamknijRef,
    onZamknij: zamknij,
    aktywny: open,
  });

  const placement = desktopOnly
    ? 'bottom-8 right-8 hidden md:flex'
    : 'bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)] right-5 flex md:bottom-8 md:right-8';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group fixed ${placement} z-40 h-12 w-12 items-center justify-center rounded-full border border-ok/40 bg-ok/60 backdrop-blur-md text-fg shadow-lg shadow-ok/25 ring-1 ring-inset ring-fg/20 transition-all hover:bg-ok/80 active:bg-ok/90 hover:scale-110 active:scale-95`}
        title="Dodaj wydarzenie"
        aria-label="Dodaj wydarzenie"
        aria-haspopup="dialog"
      >
        <Plus
          className="h-5 w-5 opacity-100 transition-transform group-hover:rotate-90"
          strokeWidth={2.5}
        />
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-6"
            onClick={zamknij}
          >
            <div className="absolute inset-0 bg-surface-0/80 backdrop-blur-md" />
            <section
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-event-title"
              className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface-1 shadow-2xl shadow-black/80"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex items-center justify-between border-b border-line px-5 py-4 md:px-6">
                <div className="flex items-center gap-3">
                  <CalendarPlus className="h-5 w-5 text-ok" />
                  <div>
                    <h2 id="new-event-title" className="text-lg font-bold text-fg">
                      Nowe wydarzenie
                    </h2>
                    <p className="text-xs text-fg-muted">
                      Trening, mecz, sparing lub turniej
                    </p>
                  </div>
                </div>
                <button
                  ref={zamknijRef}
                  type="button"
                  onClick={zamknij}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                  aria-label="Zamknij okno"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="overflow-y-auto p-3 md:p-5">
                <NowyTreningForm
                  defaultData={today}
                  onCancel={zamknij}
                />
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
