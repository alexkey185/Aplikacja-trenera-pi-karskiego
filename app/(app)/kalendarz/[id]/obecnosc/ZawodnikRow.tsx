'use client';

import { memo } from 'react';
import { Check, X } from 'lucide-react';
import { etykietaPowoduNieobecnosci } from '@/lib/deklaracje';
import { inicjalyZawodnika } from '@/lib/inicjaly';

export type Zawodnik = {
  id: number;
  imie: string;
  nazwisko: string;
  numer: number | null;
  pozycja: string | null;
};

export type StatusValue = 'obecny' | 'nieobecny' | 'nieodnotowano';
export type MarkedStatusValue = Exclude<StatusValue, 'nieodnotowano'>;

/**
 * Wygląd przycisków obecności: JEDNA neutralna baza dla obu wariantów
 * (tło `overlay-1`, obramowanie `line`, SZARA ikona) i delikatne podświetlenie
 * wybranego.
 *
 * Wcześniej zaznaczony przycisk dostawał pełny gradient z cieniem i `scale-105`,
 * przez co wyglądał jak osobny, „ciężki" element obok neutralnego sąsiada —
 * na desktopie dochodziło do tego szare tło na hover, które czytało się jak
 * trzeci stan. Potem kolor został jeszcze na ikonach NIEWYBRANYCH przycisków
 * (`text-ok` / `text-danger`), więc lista i tak świeciła zielenią i czerwienią
 * w 15 wierszach — „neutralny” był tylko kształt.
 *
 * Teraz stan spoczynkowy jest naprawdę neutralny (szary jak nieaktywne pozycje
 * dolnej nawigacji), a kolor pojawia się dopiero po wyborze — na ikonie,
 * obramowaniu i tle 20%, tak jak „Obecny/Nieobecny” u rodzica.
 */
const PRZYCISK =
  'relative w-11 h-11 md:w-10 md:h-10 rounded-xl border flex items-center justify-center transition-colors';

const NEUTRALNY =
  'border-line bg-overlay-1 text-fg-muted hover:border-line-strong hover:bg-overlay-2 hover:text-fg';

const opcje = [
  {
    value: 'obecny',
    icon: Check,
    title: 'Obecny',
    color: 'text-ok',
    wybrany: 'border-green-500/60 bg-green-500/20 text-ok-strong',
  },
  {
    value: 'nieobecny',
    icon: X,
    title: 'Nieobecny',
    color: 'text-danger',
    wybrany: 'border-red-500/60 bg-red-500/20 text-danger-soft',
  },
] as const;

export const ZawodnikRow = memo(function ZawodnikRow({
  zawodnik,
  status,
  powod,
  onChange,
  index,
}: {
  zawodnik: Zawodnik;
  status: StatusValue;
  /**
   * Powód nieobecności z deklaracji rodzica (`deklaracje_obecnosci.powod`).
   * Pokazujemy go tylko przy widocznej nieobecności — patrz
   * `etykietaPowoduNieobecnosci` w `lib/deklaracje.ts`.
   */
  powod?: string | null;
  onChange: (id: number, status: MarkedStatusValue) => void;
  index: number;
}) {
  const inicjaly = inicjalyZawodnika(zawodnik.imie, zawodnik.nazwisko);
  const opcjaAktywna = opcje.find((o) => o.value === status);
  const powodLabel = etykietaPowoduNieobecnosci(status, powod);

  return (
    <li className={`bg-surface-1/95 md:bg-surface-1/80 md:backdrop-blur-md border border-line rounded-lg md:rounded-xl px-2.5 md:px-3 py-1.5 md:py-2 animate-fadeIn stagger-${Math.min(index + 1, 8)}`}>
      <div className="flex items-center gap-2.5 md:gap-3">
        <div className="relative flex-shrink-0">
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-gradient-to-br from-surface-3 to-surface-2 border border-line flex items-center justify-center font-bold text-fg-soft text-xs md:text-xs">
            {inicjaly}
          </div>
          {zawodnik.numer != null && (
            <div className="absolute -bottom-1 -right-1 px-1 py-0 md:px-1.5 md:py-0.5 rounded bg-surface-0 border border-amber-400/40 text-warn text-[9px] font-bold leading-tight">
              {zawodnik.numer}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm truncate text-fg leading-tight">
            {zawodnik.imie} {zawodnik.nazwisko}
          </div>
          {/* Status i powód zgłoszenia w jednej linii: `Nieobecny · Choroba`.
              Powód przychodzi z deklaracji rodzica, więc dokładamy go tylko
              przy nieobecności (patrz `etykietaPowoduNieobecnosci`). */}
          <div className="text-[11px] font-medium leading-tight mt-0.5 flex items-baseline gap-1 min-w-0">
            <span className={`flex-shrink-0 ${opcjaAktywna?.color ?? 'text-fg-muted'}`}>
              {opcjaAktywna?.title ?? 'Nieodnotowano'}
            </span>
            {powodLabel && (
              <>
                <span aria-hidden="true" className="text-fg-faint">
                  ·
                </span>
                <span className="truncate text-fg-muted">{powodLabel}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex gap-1.5 md:gap-2 flex-shrink-0">
          {opcje.map((o) => {
            const Icon = o.icon;
            const aktywny = status === o.value;
            return (
              <button
                key={o.value}
                type="button"
                title={o.title}
                aria-label={o.title}
                aria-pressed={aktywny}
                onClick={() => onChange(zawodnik.id, o.value)}
                className={`${PRZYCISK} ${aktywny ? o.wybrany : NEUTRALNY}`}
              >
                {/* Ikona dziedziczy kolor przycisku: szary w spoczynku, kolorowy po wyborze. */}
                <Icon className="w-5 h-5" strokeWidth={2.5} />
              </button>
            );
          })}
        </div>
      </div>
    </li>
  );
});