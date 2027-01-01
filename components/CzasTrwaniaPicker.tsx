'use client';

import { Clock } from 'lucide-react';
import { CZASY_TRWANIA_WYDARZENIA } from '@/lib/przedzial-godzin';

/**
 * Czas trwania wydarzenia — cztery przyciski w jednej linii:
 * `Brak | 60 min | 75 min | 90 min`.
 *
 * Jeden wiersz, zero dodatkowych pól: formularz trenera ma zostać zwarty,
 * a „Brak” (`null`) jest pełnoprawną wartością domyślną — bez wybranego czasu
 * trwania rodzic widzi samą godzinę startu, dokładnie jak dotąd.
 *
 * Wartość leci do akcji w ukrytym polu `czas_trwania_min` (`''` = brak), więc
 * formularz nie potrzebuje własnej logiki poza `useState`.
 */

const OPCJE: { wartosc: number | null; etykieta: string }[] = [
  { wartosc: null, etykieta: 'Brak' },
  ...CZASY_TRWANIA_WYDARZENIA.map((min) => ({ wartosc: min, etykieta: `${min} min` })),
];

export function CzasTrwaniaPicker({
  wartosc,
  onChange,
}: {
  wartosc: number | null;
  onChange: (wartosc: number | null) => void;
}) {
  return (
    <div>
      <input
        type="hidden"
        name="czas_trwania_min"
        value={wartosc === null ? '' : String(wartosc)}
      />

      <div className="mb-1 flex items-center gap-2 sm:mb-1.5">
        <Clock className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wider text-fg-soft">
          Czas trwania
          <span className="ml-1 normal-case tracking-normal text-fg-muted">(opcjonalnie)</span>
        </span>
      </div>

      {/* `grid-cols-4` + `gap-1.5` + `px-1.5` na przycisku: przy 360 px cztery
          przyciski mieszczą się w jednej linii bez zawijania i ucinania.
          `min-h-[44px]` i `touch-manipulation` trzymają cel dotyku. */}
      <div className="grid grid-cols-4 gap-1.5">
        {OPCJE.map((opcja) => {
          const aktywny = wartosc === opcja.wartosc;
          return (
            <button
              key={opcja.etykieta}
              type="button"
              aria-pressed={aktywny}
              onClick={() => onChange(opcja.wartosc)}
              className={`flex min-h-[44px] touch-manipulation select-none items-center justify-center whitespace-nowrap rounded-xl border px-1.5 text-xs font-semibold tabular-nums transition-colors ${
                aktywny
                  ? 'border-green-400/60 bg-green-500/20 text-ok'
                  : 'border-line bg-overlay-1 text-fg-muted hover:bg-overlay-2 hover:text-fg'
              }`}
            >
              {opcja.etykieta}
            </button>
          );
        })}
      </div>
    </div>
  );
}
