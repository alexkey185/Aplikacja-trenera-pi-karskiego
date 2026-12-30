import { odmienPoLiczbie } from '@/lib/dashboard-prezentacja';

/** Formy odmiany rzeczownika „wydarzenie” dla nagłówka paska. */
const WYDARZENIA_FORMY = ['wydarzenie', 'wydarzenia', 'wydarzeń'] as const;

/**
 * Typy w kolejności, w jakiej liczymy je w podsumowaniu miesiąca.
 *
 * `trening_motoryczny` wchodzi do licznika „treningi” (z dopiskiem `(N motor.)`,
 * gdy takie zajęcia są w miesiącu), żeby suma kategorii zawsze równała się
 * „X wydarzeń” — rozbicie na osobną pozycję rozjeżdżałoby pasek na wąskim
 * ekranie i gubiło zgodność z licznikiem obok.
 */
const POZYCJE = [
  { typ: 'trening', typy: ['trening', 'trening_motoryczny'], formy: ['trening', 'treningi', 'treningów'] },
  { typ: 'mecz', typy: ['mecz'], formy: ['mecz', 'mecze', 'meczów'] },
  { typ: 'sparing', typy: ['sparing'], formy: ['sparing', 'sparingi', 'sparingów'] },
  { typ: 'turniej', typy: ['turniej'], formy: ['turniej', 'turnieje', 'turniejów'] },
] as const;

/**
 * Podsumowanie miesiąca w jednej linii — nad siatką, bo tam patrzy się najpierw.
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
 *
 * Ten sam pasek stoi w kalendarzu trenera i rodzica, dlatego prop przyjmuje
 * cokolwiek, co ma `typ` — oba panele mają własne typy wydarzeń.
 *
 * Kalendarz trenera pokazuje wydarzenia wszystkich jego drużyn, choć przełącznik
 * w nagłówku pokazuje jedną — dlatego przy liczniku stoi drobny dopisek
 * „wszystkie drużyny” (ta sama plakietka co „Nadchodzące” na pulpicie).
 * Gdy trener zawęzi widok pigułkami w legendzie, dopisek znika — licznik
 * dotyczy wtedy wybranych drużyn, a nie wszystkich.
 */
export function StatystykiMiesiaca({
  wydarzenia,
  wszystkieDruzyny = false,
}: {
  wydarzenia: readonly { typ: string }[];
  /** Czy licznik obejmuje wszystkie drużyny użytkownika (czyli czy nie ma filtra). */
  wszystkieDruzyny?: boolean;
}) {

  const liczniki = POZYCJE.map(({ typ, typy, formy }) => ({
    typ,
    formy,
    ile: wydarzenia.filter((wydarzenie) => (typy as readonly string[]).includes(wydarzenie.typ)).length,
    motor:
      typ === 'trening'
        ? wydarzenia.filter((wydarzenie) => wydarzenie.typ === 'trening_motoryczny').length
        : 0,
  }));

  return (
    <section
      className="-mx-0.5 mb-1.5 flex flex-nowrap items-center gap-x-2.5 overflow-x-auto px-0.5 pb-0.5 text-[10px] text-fg-muted [scrollbar-width:none] md:flex-wrap [&::-webkit-scrollbar]:hidden"
      aria-label="Podsumowanie miesiąca"
    >
      <span className="whitespace-nowrap font-bold uppercase tracking-wider text-fg-soft">
        {wydarzenia.length} {odmienPoLiczbie(wydarzenia.length, WYDARZENIA_FORMY)}
      </span>

      {wszystkieDruzyny && (
        <span className="flex-shrink-0 whitespace-nowrap rounded-md border border-line bg-overlay-1 px-1.5 py-0.5 text-[9px] font-semibold text-fg-faint">
          wszystkie drużyny
        </span>
      )}

      <span className="h-3 w-px flex-shrink-0 bg-line" aria-hidden="true" />

      {/* Zera na wąskim ekranie tylko rozpychają pasek (i ucinały ostatnią
          pozycję w połowie wyrazu) — na telefonie pokazujemy to, co faktycznie
          jest w miesiącu, a na desktopie pełną czwórkę. */}
      {liczniki.map(({ typ, ile, formy, motor }) => (
        <span
          key={typ}
          className={`${ile === 0 ? 'hidden md:inline-flex' : 'inline-flex'} flex-shrink-0 items-baseline gap-1 whitespace-nowrap`}
        >
          <b className={`font-semibold tabular-nums ${ile === 0 ? 'text-fg-muted' : 'text-fg'}`}>
            {ile}
          </b>
          <span>
            {odmienPoLiczbie(ile, formy)}
            {motor > 0 && <span className="text-fg-muted"> ({motor} motor.)</span>}
          </span>
        </span>
      ))}
    </section>
  );
}
