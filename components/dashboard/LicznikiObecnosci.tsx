import { Check, X } from 'lucide-react';
import { etykietaLicznika } from '@/lib/deklaracje';
import { obecnoscWydarzenia } from '@/lib/dashboard-prezentacja';
import type { StatsMap } from '@/lib/dashboard-types';

/**
 * Jedna mała pigułka z frekwencją: zielona fajka + liczba obecnych i czerwony
 * krzyżyk + liczba nieobecnych, w JEDNYM wierszu („✓ 9 │ ✗ 2”).
 *
 * Jedna forma dla całego pulpitu (tydzień na telefonie oraz „Nadchodzące”
 * na desktopie i na telefonie). Wcześniej liczby wypisywano słownie
 * („Ob.: 9 Nieob.: 2”) i na wąskim wierszu zajmowały pół szerokości, a potem
 * dwie osobne plakietki piętrzyły się jedna pod drugą — blok miał ~46 px
 * wysokości, wisiał nad dolną krawędzią wiersza i rozpychał kartę.
 * Teraz to jeden poziomy element ~20 px wysokości, wyrównany do środka wiersza,
 * więc data, godzina i frekwencja tworzą jedną linię.
 *
 * Połowa z zerem jest pomijana („✓ 0 │ ✗ 2” to szum) — `LicznikiWydarzenia`
 * i tak nie renderuje plakietki, gdy oba liczniki są zerowe.
 *
 * Ikony są `aria-hidden` — cyfry bez kontekstu nic nie mówią czytnikowi
 * ekranu, więc cała pigułka dostaje `role="img"` z pełnym zdaniem
 * („9 obecnych, 2 nieobecnych”) w `aria-label`.
 */
export function LicznikiObecnosci({
  obecni,
  nieobecni,
  className = '',
}: {
  obecni: number;
  nieobecni: number;
  /** Dodatkowe klasy układu, gdy wiersz gospodarza potrzebuje innego ułożenia. */
  className?: string;
}) {
  if (obecni <= 0 && nieobecni <= 0) return null;

  const tekst = [
    obecni > 0 ? etykietaLicznika('obecny', obecni) : null,
    nieobecni > 0 ? etykietaLicznika('nieobecny', nieobecni) : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <span
      role="img"
      aria-label={tekst}
      className={`inline-flex flex-shrink-0 items-center overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[11px] font-bold leading-none tabular-nums ${className}`.trim()}
    >
      {obecni > 0 && (
        <span className="inline-flex items-center gap-1 bg-green-500/10 px-1.5 py-[3px] text-ok-strong">
          <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3.5} />
          {obecni}
        </span>
      )}
      {obecni > 0 && nieobecni > 0 && (
        <span aria-hidden="true" className="h-3 w-px self-center bg-line" />
      )}
      {nieobecni > 0 && (
        <span className="inline-flex items-center gap-1 bg-red-500/10 px-1.5 py-[3px] text-danger-soft">
          <X aria-hidden="true" className="h-3 w-3" strokeWidth={3.5} />
          {nieobecni}
        </span>
      )}
    </span>
  );
}

/**
 * Liczniki jednego wydarzenia wyciągnięte z mapy statystyk pulpitu.
 *
 * `obecnoscWydarzenia` zwraca `null`, gdy wydarzenie nie ma sensownych danych
 * (brak wpisu, same zera, wartości ujemne albo `NaN`) — wtedy plakietki nie
 * renderują się wcale. „0 / 0” sugerowałoby, że frekwencja jest zerowa, a to
 * po prostu brak deklaracji.
 */
export function LicznikiWydarzenia({
  stats,
  id,
  className,
}: {
  stats: StatsMap;
  id: number;
  className?: string;
}) {
  const obecnosc = obecnoscWydarzenia(stats, id);
  if (!obecnosc) return null;

  return (
    <LicznikiObecnosci
      obecni={obecnosc.obecni}
      nieobecni={obecnosc.nieobecni}
      className={className}
    />
  );
}
