'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, Plus, X } from 'lucide-react';

import { NowyTreningForm } from '@/app/(app)/kalendarz/nowy/NowyTreningForm';
import { useMounted } from '@/lib/use-mounted';

export function NewEventFAB({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const placement = desktopOnly
    ? 'bottom-8 right-8 hidden md:flex'
    : 'bottom-[calc(6rem_+_var(--safe-bottom))] right-5 flex md:bottom-8 md:right-8';

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group fixed ${placement} z-40 h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-green-600 text-fg shadow-2xl shadow-green-500/50 transition-all hover:scale-110 hover:from-green-400 hover:to-green-500 hover:shadow-green-400/70 active:scale-95`}
        title="Dodaj wydarzenie"
        aria-label="Dodaj wydarzenie"
        aria-haspopup="dialog"
      >
        <Plus
          className="h-7 w-7 transition-transform group-hover:rotate-90"
          strokeWidth={2.5}
        />
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-6"
            onClick={() => setOpen(false)}
          >
            <div className="absolute inset-0 bg-surface-0/80 backdrop-blur-md" />
            <section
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
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-overlay-1 p-2 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
                  aria-label="Zamknij okno"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="overflow-y-auto p-3 md:p-5">
                <NowyTreningForm
                  defaultData={today}
                  onCancel={() => setOpen(false)}
                />
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
