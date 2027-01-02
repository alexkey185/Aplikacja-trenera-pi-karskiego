import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { PigulkaFrekwencji } from '@/components/dashboard/PigulkaFrekwencji';
import { PlakietkaOdwolane } from '@/components/PlakietkaOdwolane';
import {
  etykietaDruzyny,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorDruzyny,
  oznaczenieMeczu,
} from '@/lib/dashboard-prezentacja';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';
import { linkObecnosci } from '@/lib/obecnosc-powrot';

/**
 * Wiersz wydarzenia w mobilnym harmonogramie pulpitu.
 *
 * Ten sam układ trafia do karty „Dziś” i do kart pozostałych dni:
 * pionowy pasek drużyny, godzina, tytuł z pigułką rocznika, druga linia
 * (miejsce treningu albo szary znacznik `D`/`W` z rywalem), a po prawej
 * pigułka frekwencji i strzałka do szczegółów.
 *
 * Pasek drużyny jest osobnym elementem, a nie `border-l-4` karty: dzięki temu
 * w karcie „Dziś” wiersze mogą być rozdzielone `divide-y`, zachowując ten sam
 * wygląd co samodzielne karty pozostałych dni.
 */
export function WydarzenieMobile({
  trening,
  podsumowanie,
  zakonczone,
  className = '',
}: {
  trening: TreningZObecnoscia;
  podsumowanie?: PodsumowanieFrekwencji;
  /** Wydarzenie już się rozpoczęło/odbyło — wiersz jest przygaszony, ale klikalny. */
  zakonczone: boolean;
  className?: string;
}) {
  const etykieta = etykietaDruzyny(trening);
  const godzina = trening.godzina.slice(0, 5);
  const tytul = formatTypWydarzenia(trening.typ);
  const mecz = oznaczenieMeczu(trening);
  const miejsce = trening.miejsce?.trim();

  // Napis „zakończony” znika z ekranu — wiersz po czasie jest wyszarzony
  // (`opacity-60`), a informację dla czytników ekranu niesie `aria-label`.
  const odwolane = trening.odwolany === true;
  const powodOdwolania = trening.powod_odwolania?.trim();

  const opisDlaCzytnika = [
    tytul,
    `o ${godzina}`,
    etykieta ? `drużyna ${etykieta}` : null,
    mecz ? `${mecz.opis}: ${mecz.etykieta}` : miejsce ? `miejsce: ${miejsce}` : null,
    odwolane ? 'odwołane' : null,
    zakonczone ? 'zakończony' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Link
      href={linkObecnosci(trening.id, 'pulpit')}
      prefetch={false}
      aria-label={opisDlaCzytnika}
      className={`flex min-h-14 items-stretch gap-2 active:bg-surface-2 ${
        zakonczone ? 'opacity-60' : ''
      } ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`my-1 w-1 flex-shrink-0 rounded-full ${getKolorDruzyny(trening.druzyna_kolor)}`}
      />
      <span className="flex w-9 flex-shrink-0 items-center text-[13px] font-extrabold leading-none tabular-nums text-fg">
        {godzina}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={`min-w-0 truncate text-sm font-bold leading-tight ${
              odwolane ? 'text-fg-muted line-through' : 'text-fg'
            }`}
          >
            {tytul}
          </span>
          {odwolane && <PlakietkaOdwolane />}
          {etykieta && (
            <span
              className={`max-w-[4.5rem] flex-shrink-0 truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none ${getKolorBadge(
                trening.druzyna_kolor,
              )}`}
            >
              {etykieta}
            </span>
          )}
        </span>

        {odwolane && powodOdwolania ? (
          <span className="block min-w-0 truncate text-[11px] leading-tight text-danger">
            Powód: {powodOdwolania}
          </span>
        ) : mecz ? (
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
            <span
              role="img"
              aria-label={mecz.opis}
              title={mecz.opis}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line bg-surface-2 text-[10px] font-bold text-fg-muted"
            >
              {mecz.skrot}
            </span>
            <span className="min-w-0 truncate text-xs text-fg-muted">{mecz.etykieta}</span>
          </span>
        ) : miejsce ? (
          <span className="block min-w-0 truncate text-[11px] leading-tight text-fg-muted">
            {miejsce}
          </span>
        ) : null}
      </span>
      <span className="flex flex-shrink-0 items-center gap-1">
        <PigulkaFrekwencji podsumowanie={podsumowanie} />
        <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" aria-hidden="true" />
      </span>
    </Link>
  );
}
