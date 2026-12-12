/**
 * Czysta logika modala dnia w kalendarzu rodzica.
 *
 * Modal pokazuje „co dziś jest i czy moje dziecko będzie” — czyli musi
 * rozstrzygnąć, który status jest widoczny, gdy trener i rodzic zapisali co
 * innego. Ta reguła żyje w `ostatniZapis()` (`lib/deklaracje.ts`) i jest
 * wspólna z listą obecności oraz panelem trenera; tutaj tylko składamy ją
 * w gotowy wiersz do wyświetlenia.
 *
 * Bez tego modala rodzic musiał przewinąć całą listę wydarzeń miesiąca, żeby
 * sprawdzić jeden dzień — a na telefonie lista ma kilkadziesiąt pozycji.
 *
 * Plik jest bez `server-only`, bo woła go komponent kliencki
 * (`components/SiatkaRodzica.tsx`).
 */
import { ostatniZapis, type RozstrzygniecieFrekwencji, type ZapisZrodla } from './deklaracje';

/** Zapis jednego dziecka z jednego źródła (`obecnosc` albo `deklaracje_obecnosci`). */
export type ZapisDziecka = ZapisZrodla & { zawodnikId: number };

/** Wiersz statusu w modalu: dziecko + status z ostatniego zapisu. */
export type StatusDzieckaDnia = {
  zawodnikId: number;
  imie: string;
  /** `null` = brak wpisu trenera i brak deklaracji rodzica. */
  widoczny: RozstrzygniecieFrekwencji | null;
};

/**
 * Statusy dzieci na jednym wydarzeniu.
 *
 * `dzieci` to **wyłącznie** dzieci z drużyny tego wydarzenia — filtrowanie
 * zostawiamy wołającemu, bo tylko on zna przypisanie dziecka do drużyny.
 * Kolejność wejściowa jest zachowana (rodzic widzi dzieci zawsze w tej samej
 * kolejności, niezależnie od tego, kto odpowiedział).
 */
export function statusyDnia({
  dzieci,
  statusy = [],
  deklaracje = [],
}: {
  dzieci: readonly { id: number; imie: string }[];
  statusy?: readonly ZapisDziecka[];
  deklaracje?: readonly ZapisDziecka[];
}): StatusDzieckaDnia[] {
  return dzieci.map((dziecko) => ({
    zawodnikId: dziecko.id,
    imie: dziecko.imie,
    widoczny: ostatniZapis({
      trenera: statusy.find((wpis) => wpis.zawodnikId === dziecko.id) ?? null,
      rodzica: deklaracje.find((wpis) => wpis.zawodnikId === dziecko.id) ?? null,
    }),
  }));
}

/**
 * Etykieta statusu w modalu — te same słowa, co na liście wydarzeń miesiąca.
 *
 * Rozróżnienie „obecny” (wpis trenera, czyli fakt z listy obecności) od
 * „zgłoszona obecność” (deklaracja rodzica, czyli zapowiedź) jest istotne:
 * rodzic musi wiedzieć, czy trener już potwierdził obecność dziecka, czy to
 * nadal tylko jego własna deklaracja.
 */
export function etykietaStatusu(widoczny: RozstrzygniecieFrekwencji | null): string {
  if (!widoczny) return 'brak wpisu';
  if (widoczny.zrodlo === 'trener') {
    return widoczny.status === 'obecny' ? 'obecny' : 'nieobecny';
  }
  return widoczny.status === 'obecny' ? 'zgłoszona obecność' : 'zgłoszona nieobecność';
}
