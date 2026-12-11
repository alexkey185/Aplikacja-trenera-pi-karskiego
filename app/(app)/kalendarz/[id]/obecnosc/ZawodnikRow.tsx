'use client';

import { memo } from 'react';
import { Check, Trash2, User, X } from 'lucide-react';
import { POWOD_LABEL, STATUS_DEKLARACJI_LABEL, type StatusDeklaracji } from '@/lib/deklaracje';
import { inicjalyZawodnika } from '@/lib/inicjaly';

export type Zawodnik = {
  id: number;
  imie: string;
  nazwisko: string;
  numer: number | null;
  pozycja: string | null;
};

/** Deklaracja rodzica dla jednego zawodnika i jednego wydarzenia. */
export type DeklaracjaZawodnika = {
  status: StatusDeklaracji;
  /** Wartość z `POWODY_NIEOBECNOSCI` (np. `choroba`); `null` przy „obecny”. */
  powod: string | null;
  /** ISO ostatniego zapisu rodzica — rozstrzyga z wpisem trenera, kto jest nowszy. */
  zapisano?: string | null;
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
  deklaracja,
  odRodzica = false,
  odTrenera = false,
  onUsunDeklaracje,
  onChange,
  index,
}: {
  zawodnik: Zawodnik;
  status: StatusValue;
  /** Zgłoszenie rodzica — powód i podpowiedź, kto już odpowiedział. */
  deklaracja?: DeklaracjaZawodnika;
  /**
   * `true`, gdy pokazany status pochodzi z deklaracji rodzica i jest to
   * OSTATNI zapis tego wiersza. Wtedy pod nazwiskiem stoi plakietka
   * „od rodzica”, żeby trener wiedział, kto już odpowiedział — i że tapnięcie
   * zamienia to zgłoszenie na jego własny, nowszy wpis.
   */
  odRodzica?: boolean;
  /**
   * `true`, gdy rodzic odpowiedział, ale nowszy jest wpis trenera. Status jest
   * wtedy jego (ostatni zapis wygrywa), a plakietka tylko przypomina, że
   * zgłoszenie rodzica zostało nadpisane tapnięciem na treningu.
   */
  odTrenera?: boolean;
  /**
   * Zdjęcie zgłoszenia rodzica — kadra może wyczyścić deklarację, która jest
   * pomyłką. Sam tap w status jej nie usunie (rodzic mógł odpowiedzieć
   * w dobrej wierze), więc kasowanie ma własny, nazwany przycisk.
   */
  onUsunDeklaracje?: (id: number) => void;
  onChange: (id: number, status: MarkedStatusValue) => void;
  index: number;
}) {
  const inicjaly = inicjalyZawodnika(zawodnik.imie, zawodnik.nazwisko);
  const opcjaAktywna = opcje.find((o) => o.value === status);
  const statusZRodzica = odRodzica && deklaracja ? deklaracja.status : null;
  const powodZgloszenia = deklaracja?.powod
    ? (POWOD_LABEL[deklaracja.powod] ?? deklaracja.powod)
    : 'bez powodu';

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
          <div className={`text-[11px] font-medium truncate leading-tight mt-0.5 ${opcjaAktywna?.color ?? 'text-fg-muted'}`}>
            {opcjaAktywna?.title ?? 'Nieodnotowano'}
          </div>
          {deklaracja && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {statusZRodzica && (
                <div
                  className={`inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-tight ${
                    statusZRodzica === 'nieobecny'
                      ? 'border-red-400/40 bg-red-500/15 text-danger-soft'
                      : 'border-green-400/40 bg-green-500/15 text-ok-soft'
                  }`}
                  title={
                    statusZRodzica === 'nieobecny'
                      ? `Rodzic zgłosił nieobecność: ${powodZgloszenia}. Tapnięcie zapisuje Twój wpis na liście.`
                      : 'Rodzic zgłosił obecność. Tapnięcie zapisuje Twój wpis na liście.'
                  }
                >
                  <User aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                  <span className="truncate">
                    od rodzica
                    {statusZRodzica === 'nieobecny' && deklaracja?.powod
                      ? ` · ${powodZgloszenia}`
                      : ''}
                  </span>
                </div>
              )}
              {odTrenera && (
                <div
                  className="inline-flex max-w-full items-center gap-1 rounded border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-fg-muted"
                  title={`Rodzic zgłosił wcześniej: ${STATUS_DEKLARACJI_LABEL[deklaracja.status]}. Widoczny jest Twój nowszy wpis — ostatni zapis wygrywa.`}
                >
                  <span className="truncate">od trenera</span>
                </div>
              )}
              {onUsunDeklaracje && (
                // Zgłoszenie rodzica da się ZDJĄĆ — bez tego pomyłka rodzica
                // wracała na wierzch po każdym cofnięciu wpisu trenera.
                <button
                  type="button"
                  onClick={() => onUsunDeklaracje(zawodnik.id)}
                  aria-label={`Usuń zgłoszenie rodzica (${zawodnik.imie} ${zawodnik.nazwisko})`}
                  title="Usuń zgłoszenie rodzica — wiersz wróci do „Nieodnotowano” (Twój wpis zostaje)"
                  className="inline-flex min-h-8 items-center gap-1 rounded border border-line bg-overlay-1 px-1.5 text-[10px] font-semibold leading-none text-fg-muted transition-colors hover:border-red-400/50 hover:bg-red-500/15 hover:text-danger-soft"
                >
                  <Trash2 aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                  usuń
                </button>
              )}
            </div>
          )}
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