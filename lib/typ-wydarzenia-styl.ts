/**
 * Wygląd typu wydarzenia w kalendarzu rodzica — jedno źródło dla siatki
 * i modala dnia.
 *
 * Wcześniej mapa stała w `app/(rodzic)/rodzic/kalendarz/page.tsx` i wystarczyło
 * dopisać modal pod siatką, żeby typ wydarzenia miał w nim inny kolor niż
 * w liście pod spodem. Teraz oba miejsca czytają ten sam wpis.
 *
 * Kolory to wyłącznie tokeny motywu (`text-ok`, `text-danger`, `text-info`,
 * `text-fg`) plus odcienie Tailwinda dopuszczone przez
 * `lib/theme-literals.test.ts` — zero literalnej bieli/czerni i szarości
 * z palety, bo jeden z motywów zrobiłby się nieczytelny.
 */

export type StylTypu = { kropka: string; badge: string; label: string };

export const TYP_STYL: Record<string, StylTypu> = {
  trening: {
    kropka: 'bg-green-400',
    badge: 'border-green-400/40 bg-green-500/20 text-ok-soft',
    label: 'Trening',
  },
  // Motoryka: błękit z tokenów motywu (`--color-motor*`) — odróżnia ją od
  // zielonego treningu w obu motywach i nie koliduje ze statusami obecności.
  trening_motoryczny: {
    kropka: 'bg-motor',
    badge: 'border-motor/40 bg-motor/20 text-motor-strong',
    label: 'Motoryczny',
  },
  mecz: {
    kropka: 'bg-red-400',
    badge: 'border-red-400/40 bg-red-500/20 text-danger-soft',
    label: 'Mecz',
  },
  sparing: {
    kropka: 'bg-blue-400',
    badge: 'border-blue-400/40 bg-blue-500/20 text-info-strong',
    label: 'Sparing',
  },
  turniej: {
    kropka: 'bg-purple-400',
    badge: 'border-purple-400/40 bg-purple-500/20 text-fg',
    label: 'Turniej',
  },
};

/** Typ spoza listy (np. „zebranie” dopisane w bazie) — neutralny, ale czytelny. */
export const TYP_DOMYSLNY: StylTypu = {
  kropka: 'bg-fg-muted',
  badge: 'border-line bg-overlay-1 text-fg-muted',
  label: 'Zajęcia',
};

/** Styl dla typu wydarzenia; nieznany typ dostaje wariant neutralny. */
export function stylTypu(typ: string | null | undefined): StylTypu {
  return (typ && TYP_STYL[typ]) || TYP_DOMYSLNY;
}
