import Link from 'next/link';
import { Calendar, Users } from 'lucide-react';

import {
  IkonaPlusFab,
  KLASA_FAB_SZKLO,
  POZYCJA_FAB_MOBILNA,
} from '@/components/FabPlus';

/**
 * Dolna część pulpitu mobilnego: skróty `Kadra` / `Plan` oraz przycisk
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
      <section aria-label="Skróty pulpitu" className="grid grid-cols-2 gap-2">
        <Link
          href="/kadra"
          prefetch={false}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <Users className="h-4 w-4" />
          Kadra
        </Link>
        <Link
          href="/kalendarz"
          prefetch={false}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-2 py-3 text-sm font-semibold text-fg active:bg-surface-3"
        >
          <Calendar className="h-4 w-4" />
          Plan
        </Link>
      </section>

      {/* FAB szybkiego dodawania wydarzenia: 56 px, tuż nad pływającą kapsułą
          nawigacji (`bottom` = 72 px, czyli ~10 px zapasu nad 62 px paskiem
          leżącym przy dolnej krawędzi). */}
      <Link
        href="/kalendarz/nowy"
        prefetch={false}
        aria-label="Dodaj wydarzenie"
        className={`${KLASA_FAB_SZKLO} flex ${POZYCJA_FAB_MOBILNA}`}
      >
        <IkonaPlusFab />
      </Link>
    </>
  );
}
