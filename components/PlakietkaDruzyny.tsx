/**
 * Plakietka zakresu danych: „tylko aktywna drużyna: KS Wielopole 2014”.
 *
 * Statystyki i Sezon liczą jedną drużynę — tę wybraną w przełączniku
 * w nagłówku — a Pulpit i Kalendarz pokazują wszystkie drużyny trenera.
 * Bez podpisu liczby z tych pierwszych ekranów wyglądały, jakby obejmowały
 * cały klub (audyt 25.12, F15 → R14). Ta sama plakietka co „wszystkie
 * drużyny” na pulpicie (`PanelBocznyDesktop`) i w kalendarzu
 * (`StatystykiMiesiaca`).
 */
export function PlakietkaDruzyny({ nazwa }: { nazwa: string | null }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-overlay-1 px-1.5 py-0.5 text-[10px] font-semibold text-fg-faint">
      <span className="whitespace-nowrap">tylko aktywna drużyna:</span>
      <span className="truncate text-fg-soft">{nazwa ?? 'Nasza drużyna'}</span>
    </span>
  );
}
