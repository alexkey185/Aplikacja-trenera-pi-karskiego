/**
 * Notatka trenera do wydarzenia (`treningi.notatki`) — widoczna dla rodzica.
 *
 * Do 2026-12-25 kolumna `treningi.notatki` nie była czytana w `app/(rodzic)/**`
 * w ogóle: trener wpisywał „Zbiórka 17:30”, a rodzic nie miał tego gdzie
 * zobaczyć. Teraz ten sam blok stoi na trzech ekranach rodzica (panel, karta
 * dziecka, kalendarz), więc copy i wygląd są w jednym miejscu — tak jak
 * `ObecnoscSzybka` albo `IkonaTypu`.
 *
 * Pole w formularzu trenera jest podpisane „Informacja dla rodziców / notatka”
 * (`FormField hint`), żeby nikt nie wpisał tam prywatnej uwagi o zawodniku —
 * od notatek o zawodniku jest `zawodnicy.notatki` („Notatki trenera” na karcie
 * zawodnika, widoczne tylko dla kadry).
 *
 * Pusty albo białoznakowy tekst = brak bloku (nie renderujemy pustej ramki).
 */
export function NotatkaWydarzenia({
  notatki,
  className = '',
}: {
  notatki: string | null | undefined;
  className?: string;
}) {
  const tekst = notatki?.trim();
  if (!tekst) return null;

  return (
    <p
      className={`whitespace-pre-wrap rounded-xl border border-line bg-overlay-1 px-3 py-2 text-xs leading-relaxed text-fg-soft ${className}`}
    >
      <span className="mr-1 font-semibold text-fg">Informacja od trenera:</span>
      {tekst}
    </p>
  );
}
