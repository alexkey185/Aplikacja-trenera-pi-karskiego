'use client';

import { Printer } from 'lucide-react';

/** Przycisk otwiera systemowe okno druku (Zapisz jako PDF, A4, pionowo). */
export function DrukujPrzycisk() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
    >
      <Printer className="h-4 w-4 shrink-0" aria-hidden />
      Zapisz / Drukuj PDF (A4)
    </button>
  );
}
