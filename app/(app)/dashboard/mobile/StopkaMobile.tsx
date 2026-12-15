import Link from 'next/link';
import { BarChart3, Plus, Users } from 'lucide-react';

/**
 * Dolna część pulpitu mobilnego: skróty `Kadra` / `Dane` oraz przycisk
 * dodawania wydarzenia (FAB).
 *
 * Karta „FREKWENCJA · <MIESIĄC>” i lista „NADCHODZĄCE” zostały usunięte
 * z widoku telefonu — harmonogram bieżącego tygodnia kończy się bezpośrednio
 * wierszem skrótów, a pełne statystyki i przyszłe wydarzenia są dostępne
 * z dolnej nawigacji.
 */
export function StopkaMobile() {
  return (
    <>
      <section className="grid grid-cols-2 gap-2">
        <Link
          href="/kadra"
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <Users className="h-4 w-4" />
          Kadra
        </Link>
        <Link
          href="/statystyki"
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <BarChart3 className="h-4 w-4" />
          Dane
        </Link>
      </section>

      {/* FAB szybkiego dodawania wydarzenia: 56 px, tuż nad pływającą kapsułą
          nawigacji (`bottom` = 8 px + safe area + 72 px, czyli ~10 px zapasu). */}
      <Link
        href="/kalendarz/nowy"
        aria-label="Dodaj wydarzenie"
        className="fixed bottom-[calc(0.5rem_+_env(safe-area-inset-bottom)_+_4.5rem)] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-ok/40 bg-ok/60 backdrop-blur-md text-fg shadow-lg shadow-ok/25 ring-1 ring-inset ring-fg/20 transition-all hover:bg-ok/80 active:bg-ok/90 active:scale-95"
      >
        <Plus className="h-6 w-6 opacity-100" strokeWidth={2.5} />
      </Link>
    </>
  );
}
