import { UserCheck, UserX } from 'lucide-react';
import { etykietaLicznika } from '@/lib/deklaracje';
import { obecnoscWydarzenia } from '@/lib/dashboard-prezentacja';
import type { StatsMap } from '@/lib/dashboard-types';

/**
 * Dwie małe plakietki z frekwencją: zielona fajka + liczba obecnych, czerwony
 * krzyżyk + liczba nieobecnych.
 *
 * Jedna forma dla całego pulpitu (tydzień na telefonie oraz „Nadchodzące”
 * na desktopie i na telefonie). Wcześniej liczby wypisywano słownie
 * („Ob.: 9 Nieob.: 2”) i na wąskim wierszu zajmowały pół szerokości, a dwóch
 * cyfr w dwóch kolumnach nie dało się przeskanować wzrokiem.
 *
 * Ikony są `aria-hidden`, bo same cyfry nic nie mówią czytnikowi ekranu —
 * pełne zdanie („9 obecnych, 2 nieobecnych”) idzie w `sr-only`.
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
  return (
    <span className={`flex flex-shrink-0 flex-col items-end gap-1 ${className}`.trim()}>
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-1 rounded-md border border-green-500/25 bg-green-500/10 px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-ok-strong"
      >
        <UserCheck className="h-3 w-3" />
        {obecni}
      </span>
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-1 rounded-md border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-danger-soft"
      >
        <UserX className="h-3 w-3" />
        {nieobecni}
      </span>
      <span className="sr-only">
        {etykietaLicznika('obecny', obecni)}, {etykietaLicznika('nieobecny', nieobecni)}
      </span>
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
