'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, UserRound, X } from 'lucide-react';

import { NowyZawodnikForm } from '@/app/(app)/zawodnicy/nowy/NowyZawodnikForm';
import { useMounted } from '@/lib/use-mounted';

export function NewPlayerFAB() {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();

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
      {/* `md:hidden`: od `md` w górę pasek kadry ma własny przycisk „Dodaj
          zawodnika”, więc FAB dublowałby akcję i zasłaniał kropki obecności
          w ostatnich wierszach listy. Na telefonie jest jedyną akcją dodania —
          w zasięgu kciuka, bez zabierania miejsca wyszukiwarce. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group fixed bottom-[calc(6rem_+_var(--safe-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-green-500 to-green-600 text-fg shadow-2xl shadow-green-500/50 transition-all hover:scale-110 hover:from-green-400 hover:to-green-500 hover:shadow-green-400/70 active:scale-95 md:hidden"
        title="Dodaj zawodnika"
        aria-label="Dodaj zawodnika"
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
              aria-labelledby="new-player-title"
              className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface-1 shadow-2xl shadow-black/80"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex items-center justify-between border-b border-line px-5 py-4 md:px-6">
                <div className="flex items-center gap-3">
                  <UserRound className="h-5 w-5 text-ok" />
                  <div>
                    <h2 id="new-player-title" className="text-lg font-bold text-fg">
                      Nowy zawodnik
                    </h2>
                    <p className="text-xs text-fg-muted">Dodaj do składu drużyny</p>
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
                <NowyZawodnikForm onCancel={() => setOpen(false)} />
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
