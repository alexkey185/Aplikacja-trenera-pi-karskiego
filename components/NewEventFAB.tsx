'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarPlus, Plus, X } from 'lucide-react';

import { NowyTreningForm } from '@/app/(app)/kalendarz/nowy/NowyTreningForm';

export function NewEventFAB({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'));
  const placement = desktopOnly
    ? 'bottom-8 right-8 hidden md:flex'
    : 'bottom-24 right-5 flex md:bottom-8 md:right-8';

  useEffect(() => {
    setMounted(true);
  }, []);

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
        className={`group fixed ${placement} z-40 h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-green-600 text-white shadow-2xl shadow-green-500/50 transition-all hover:scale-110 hover:from-green-400 hover:to-green-500 hover:shadow-green-400/70 active:scale-95`}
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
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" />
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-event-title"
              className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl shadow-black/80"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 md:px-6">
                <div className="flex items-center gap-3">
                  <CalendarPlus className="h-5 w-5 text-green-400" />
                  <div>
                    <h2 id="new-event-title" className="text-lg font-bold text-white">
                      Nowe wydarzenie
                    </h2>
                    <p className="text-xs text-white/60">
                      Trening, mecz, sparing lub turniej
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-white/5 p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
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
