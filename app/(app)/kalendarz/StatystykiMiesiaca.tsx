import { stylTypu } from './constants';
import type { WydarzenieKalendarza } from './types';

const KOLEJNOSC = ['trening', 'mecz', 'sparing', 'turniej'] as const;

/**
 * Statystyki miesiąca w jednym pasku.
 *
 * Wcześniej desktop miał cztery duże karty (`StatCard`) po ~90 px wysokości,
 * które spychały kalendarz pod linię zgięcia. Teraz to cztery małe plakietki
 * w jednym wierszu — ta sama informacja, ułamek miejsca.
 */
export function StatystykiMiesiaca({
  wydarzenia,
}: {
  wydarzenia: readonly WydarzenieKalendarza[];
}) {
  const liczniki = KOLEJNOSC.map((typ) => ({
    typ,
    styl: stylTypu(typ),
    ile: wydarzenia.filter((wydarzenie) => wydarzenie.typ === typ).length,
  }));

  return (
    <section
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-line bg-surface-1/80 px-3 py-2"
      aria-label="Podsumowanie miesiąca"
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
        {wydarzenia.length} w miesiącu
      </span>
      {liczniki.map(({ typ, styl, ile }) => (
        <span key={typ} className="inline-flex items-center gap-1 text-[11px] text-fg-soft">
          <span className={`w-1.5 h-1.5 rounded-full ${styl.kropka}`} aria-hidden="true" />
          <span className={ile === 0 ? 'text-fg-muted' : 'font-semibold text-fg'}>{ile}</span>
          <span className="text-fg-muted">{styl.label.toLowerCase()}</span>
        </span>
      ))}
    </section>
  );
}
