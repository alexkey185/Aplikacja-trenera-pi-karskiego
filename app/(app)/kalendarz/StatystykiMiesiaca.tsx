import { odmienPoLiczbie } from '@/lib/dashboard-prezentacja';
import type { WydarzenieKalendarza } from './types';

/** Formy odmiany rzeczownika „wydarzenie” dla nagłówka paska. */
const WYDARZENIA_FORMY = ['wydarzenie', 'wydarzenia', 'wydarzeń'] as const;

/** Typy w kolejności, w jakiej liczymy je w podsumowaniu miesiąca. */
const POZYCJE = [
  { typ: 'trening', formy: ['trening', 'treningi', 'treningów'] },
  { typ: 'mecz', formy: ['mecz', 'mecze', 'meczów'] },
  { typ: 'sparing', formy: ['sparing', 'sparingi', 'sparingów'] },
  { typ: 'turniej', formy: ['turniej', 'turnieje', 'turniejów'] },
] as const;

/**
 * Podsumowanie miesiąca w jednej linii — nad siatką, bo tam trener patrzy
 * najpierw.
 *
 * Wcześniej desktop miał cztery karty `StatCard` po ~90 px wysokości; po
 * skróceniu do plakietek pasek wylądował w prawej kolumnie, czyli na telefonie
 * dopiero pod siatką — poza pierwszym ekranem. Teraz to jedna linia tekstu
 * w karcie kalendarza: „27 wydarzeń │ 18 treningów 5 meczów 4 sparingi
 * 0 turniejów”. Na wąskim ekranie pasek przewija się w poziomie (ukryty
 * scrollbar), zamiast łamać na dwie linie i spychać siatkę w dół.
 *
 * Kropki typów zniknęły razem z kolorami typów w siatce — kolor w kalendarzu
 * znaczy teraz drużynę, a typ jest nazwany słowem przy liczbie.
 */
export function StatystykiMiesiaca({
  wydarzenia,
}: {
  wydarzenia: readonly WydarzenieKalendarza[];
}) {
  const liczniki = POZYCJE.map(({ typ, formy }) => ({
    typ,
    formy,
    ile: wydarzenia.filter((wydarzenie) => wydarzenie.typ === typ).length,
  }));

  return (
    <section
      className="-mx-0.5 mb-1.5 flex flex-nowrap items-center gap-x-2.5 overflow-x-auto px-0.5 pb-0.5 text-[10px] text-fg-muted [scrollbar-width:none] md:flex-wrap [&::-webkit-scrollbar]:hidden"
      aria-label="Podsumowanie miesiąca"
    >
      <span className="whitespace-nowrap font-bold uppercase tracking-wider text-fg-soft">
        {wydarzenia.length} {odmienPoLiczbie(wydarzenia.length, WYDARZENIA_FORMY)}
      </span>

      <span className="h-3 w-px flex-shrink-0 bg-line" aria-hidden="true" />

      {/* Zera na wąskim ekranie tylko rozpychają pasek (i ucinały ostatnią
          pozycję w połowie wyrazu) — na telefonie pokazujemy to, co faktycznie
          jest w miesiącu, a na desktopie pełną czwórkę. */}
      {liczniki.map(({ typ, ile, formy }) => (
        <span
          key={typ}
          className={`${ile === 0 ? 'hidden md:inline-flex' : 'inline-flex'} flex-shrink-0 items-baseline gap-1 whitespace-nowrap`}
        >
          <b className={`font-semibold tabular-nums ${ile === 0 ? 'text-fg-muted' : 'text-fg'}`}>
            {ile}
          </b>
          <span>{odmienPoLiczbie(ile, formy)}</span>
        </span>
      ))}
    </section>
  );
}

