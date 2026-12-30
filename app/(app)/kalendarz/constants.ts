export const MIESIACE_SKROT = [
  'Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze',
  'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru',
] as const;

/**
 * Styl wydarzenia w kalendarzu — jeden zestaw kolorów dla siatki, listy dnia
 * i legendy, żeby kropka w kalendarzu miała ten sam kolor co wiersz wydarzenia.
 * Kolory odpowiadają opisowi na stronie głównej: trening zielony, sparing
 * żółty, turniej fioletowy, mecz czerwony.
 */
export type StylTypu = {
  label: string;
  /** Kropka w siatce miesiąca. */
  kropka: string;
  /** Plakietka przy wierszu wydarzenia. */
  badge: string;
  /** Lewa krawędź wiersza. */
  border: string;
};

export const TYP_STYL: Record<string, StylTypu> = {
  trening: {
    label: 'Trening',
    kropka: 'bg-green-500',
    badge: 'bg-green-500/10 text-ok border-green-500/25',
    border: 'border-l-green-500',
  },
  // Motoryka ma własny, błękitny akcent z tokenów motywu (`--color-motor`),
  // żeby w liście dnia i legendzie odróżniała się od zieleni zwykłego treningu
  // i od kolorów statusów obecności (zielony/czerwony).
  trening_motoryczny: {
    label: 'Motoryczny',
    kropka: 'bg-motor',
    badge: 'bg-motor/10 text-motor border-motor/25',
    border: 'border-l-motor',
  },
  mecz: {
    label: 'Mecz',
    kropka: 'bg-red-500',
    badge: 'bg-red-500/10 text-danger border-red-500/25',
    border: 'border-l-red-500',
  },
  sparing: {
    label: 'Sparing',
    kropka: 'bg-amber-400',
    badge: 'bg-amber-500/10 text-warn border-amber-500/25',
    border: 'border-l-amber-400',
  },
  turniej: {
    label: 'Turniej',
    kropka: 'bg-purple-500',
    badge: 'bg-purple-500/10 text-fun border-purple-500/25',
    border: 'border-l-purple-500',
  },
};

/** Styl typu wydarzenia z bezpiecznym fallbackiem dla nieznanej wartości. */
export function stylTypu(typ: string): StylTypu {
  return TYP_STYL[typ] ?? TYP_STYL.trening;
}
