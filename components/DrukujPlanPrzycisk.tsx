'use client';

import { Printer } from 'lucide-react';

/**
 * „Drukuj / Zapisz PDF” na ekranie planu tygodnia (trener i rodzic).
 *
 * Otwiera systemowe okno druku — w nim wybiera się „Zapisz jako PDF”.
 * Świadomie bez generowania PDF-a w przeglądarce: arkusz A4 jest zwykłym
 * HTML-em z `@page` (patrz `app/globals.css`), więc wydruk i PDF są tym samym
 * dokumentem co podgląd na ekranie.
 */
export function DrukujPlanPrzycisk() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
    >
      <Printer className="h-4 w-4 shrink-0" aria-hidden />
      Drukuj / Zapisz PDF
    </button>
  );
}
