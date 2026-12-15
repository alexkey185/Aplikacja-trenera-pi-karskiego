import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import {
  etykietaDruzyny,
  formatTypWydarzenia,
  getKolorBadge,
  getKolorDruzyny,
} from '@/lib/dashboard-prezentacja';
import type { PodsumowanieFrekwencji } from '@/lib/deklaracje';
import type { TreningZObecnoscia } from '@/lib/dashboard-types';
import { linkObecnosci } from '@/lib/obecnosc-powrot';

/**
 * Wiersz wydarzenia w mobilnym harmonogramie tygodnia.
 *
 * Ten sam układ trafia do karty „Dziś” i do osobnych kart pozostałych dni:
 * pionowy pasek drużyny, godzina, tytuł z pigułką rocznika, miejsce ze statusem
 * „zakończony”, a po prawej pigułka obecności i strzałka do szczegółów.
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
  /** Wydarzenie już się rozpoczęło/odbyło — pokazujemy obecnych i nieobecnych. */
  zakonczone: boolean;
  className?: string;
}) {
  const etykieta = etykietaDruzyny(trening);
  const godzina = trening.godzina.slice(0, 5);
  const tytul = `${formatTypWydarzenia(trening.typ)}${
    trening.przeciwnik ? ` vs. ${trening.przeciwnik}` : ''
  }`;

  return (
    <Link
      href={linkObecnosci(trening.id, 'pulpit')}
      className={`flex min-h-14 items-stretch gap-2 active:bg-surface-2 ${className}`.trim()}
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
          <span className="min-w-0 truncate text-sm font-bold leading-tight text-fg">
            {tytul}
          </span>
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
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] leading-tight text-fg-muted">
          {trening.miejsce && <span className="min-w-0 truncate">{trening.miejsce}</span>}
          {zakonczone && (
            <span className="flex-shrink-0 whitespace-nowrap text-[10px] font-semibold text-fg-faint">
              zakończony
            </span>
          )}
        </span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-1">
        <PigulkaObecnosciMobile podsumowanie={podsumowanie} zakonczone={zakonczone} />
        <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" />
      </span>
    </Link>
  );
}

/**
 * Statusowa pigułka obecności w wierszu mobilnym.
 *
 * Trzy stany wynikają z fazy wydarzenia i danych, które już mamy w `pigulki`:
 *  • po rozpoczęciu — obecni i nieobecni (`✓ 6 │ ✕ 10`),
 *  • przed wydarzeniem z deklaracjami — obecni, nieobecni i bez odpowiedzi,
 *  • przed wydarzeniem bez deklaracji — sama wielkość kadry (`16 zaw.`).
 *
 * Ikony są tylko wizualne; pełny opis dla czytnika ekranu niesie `aria-label`.
 * Kolory pochodzą z tokenów motywu (`ok`, `danger`, `overlay`), więc pigułka
 * czyta się w obu motywach.
 */
function PigulkaObecnosciMobile({
  podsumowanie,
  zakonczone,
}: {
  podsumowanie?: PodsumowanieFrekwencji;
  zakonczone: boolean;
}) {
  const obecni = podsumowanie?.obecni ?? 0;
  const nieobecni = podsumowanie?.nieobecni ?? 0;
  const bezOdpowiedzi = Math.max(podsumowanie?.bezOdpowiedzi ?? 0, 0);
  const maDeklaracje = obecni + nieobecni > 0;
  const kadra = obecni + nieobecni + bezOdpowiedzi;

  if (!zakonczone && !maDeklaracje) {
    return (
      <span
        role="img"
        aria-label={`${kadra} zawodników w kadrze`}
        title={`${kadra} zawodników w kadrze`}
        className="inline-flex flex-shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-overlay-1 px-2 py-1 text-[10px] font-bold leading-none tabular-nums text-fg-soft"
      >
        {kadra} zaw.
      </span>
    );
  }

  const opis = [
    `${obecni} obecnych`,
    `${nieobecni} nieobecnych`,
    ...(zakonczone ? [] : [`${bezOdpowiedzi} bez odpowiedzi`]),
  ].join(', ');

  return (
    <span
      role="img"
      aria-label={`Frekwencja: ${opis}`}
      className="inline-flex flex-shrink-0 items-center overflow-hidden whitespace-nowrap rounded-full border border-line bg-overlay-1 text-[10px] font-extrabold leading-none tabular-nums"
    >
      <SegmentPigulki symbol="✓" liczba={obecni} klasa="bg-ok/15 text-ok-soft" />
      <PrzedzielnikPigulki />
      <SegmentPigulki symbol="✕" liczba={nieobecni} klasa="bg-danger/15 text-danger-soft" />
      {!zakonczone && (
        <>
          <PrzedzielnikPigulki />
          <SegmentPigulki
            symbol="?"
            liczba={bezOdpowiedzi}
            klasa="bg-overlay-2 text-fg-soft"
          />
        </>
      )}
    </span>
  );
}

function SegmentPigulki({
  symbol,
  liczba,
  klasa,
}: {
  symbol: string;
  liczba: number;
  klasa: string;
}) {
  return (
    <span className={`inline-flex items-center gap-0.5 px-1 py-[5px] ${klasa}`}>
      <span aria-hidden="true">{symbol}</span>
      <span>{liczba}</span>
    </span>
  );
}

function PrzedzielnikPigulki() {
  return <span aria-hidden="true" className="h-3 w-px self-center bg-line-strong" />;
}
