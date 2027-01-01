/**
 * Ogłoszenia drużyny — jednokierunkowy przekaz od kadry do rodziców.
 *
 * Bez komentarzy, bez „nieprzeczytanych”, bez czatu: trener pisze krótką
 * informację (max 280 znaków), rodzic widzi u góry panelu maks. 3 najnowsze
 * aktywne ogłoszenia swoich drużyn. Ta sama treść może pójść push-em
 * (`tag ogloszenie-{id}`) albo zostać skopiowana na WhatsAppa.
 *
 * Moduł jest czysty (bez Supabase i Reacta), więc walidacja i wygasanie są
 * testowalne w Vitest.
 */

/** Limit treści — jedno źródło w `lib/schemas.ts` (Zod + `CHECK` w bazie). */
export { OGLOSZENIE_TRESC_MAX } from './schemas';

/** Ile najnowszych ogłoszeń widzi rodzic na panelu. */
export const OGLOSZENIA_NA_PANELU = 3;

/** Warianty ważności w UI (dni). `null` = bez terminu. */
export const DNI_WAZNOSCI_OGLOSZENIA = [3, 7, 14] as const;

export type DniWaznosci = (typeof DNI_WAZNOSCI_OGLOSZENIA)[number];

export type Ogloszenie = {
  id: string;
  druzynaId: string;
  /** Nazwa drużyny — pokazywana tylko, gdy rodzic ma dzieci w >1 drużynie. */
  druzynaNazwa?: string;
  tresc: string;
  wygasaAt: string | null;
  createdAt: string;
  autorId: string;
};

/** Zdanie „za ile wygasa” do podpisu pod ogłoszeniem (albo `null`). */
export function opisWaznosci(wygasaAt: string | null, teraz: Date = new Date()): string | null {
  if (!wygasaAt) return null;
  const koniec = Date.parse(wygasaAt);
  if (Number.isNaN(koniec)) return null;
  const dni = Math.ceil((koniec - teraz.getTime()) / 86_400_000);
  if (dni <= 0) return null;
  if (dni === 1) return 'Wygasa dziś';
  if (dni <= 4) return `Jeszcze ${dni} dni`;
  return `Ważne do ${new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(koniec))}`;
}

/** Czy ogłoszenie jest jeszcze aktywne (brak terminu = aktywne bez końca). */
export function czyAktywne(ogloszenie: Pick<Ogloszenie, 'wygasaAt'>, teraz: Date = new Date()): boolean {
  if (!ogloszenie.wygasaAt) return true;
  const koniec = Date.parse(ogloszenie.wygasaAt);
  return Number.isNaN(koniec) ? true : koniec > teraz.getTime();
}

/** Najnowsze aktywne ogłoszenia — maks. `limit` (domyślnie 3 na panelu). */
export function aktywneOgloszenia(
  lista: readonly Ogloszenie[],
  limit: number = OGLOSZENIA_NA_PANELU,
  teraz: Date = new Date(),
): Ogloszenie[] {
  return [...lista]
    .filter((ogloszenie) => czyAktywne(ogloszenie, teraz))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

/**
 * Termin ważności liczony od teraz (`dni` z UI). `null` = bez terminu;
 * nieznana liczba dni też daje `null`, żeby nie zapisać przypadkowej daty
 * z kosmosu.
 */
export function wygasaZaDni(dni: number | null | undefined, teraz: Date = new Date()): string | null {
  if (dni === null || dni === undefined) return null;
  if (!Number.isFinite(dni) || dni <= 0) return null;
  return new Date(teraz.getTime() + dni * 86_400_000).toISOString();
}

/** Gotowa treść do wklejenia na WhatsAppa / SMS. */
export function tekstOgloszeniaNaWhatsApp({
  tresc,
  druzynaNazwa,
}: {
  tresc: string;
  druzynaNazwa?: string | null;
}): string {
  const prefiks = druzynaNazwa?.trim() ? `${druzynaNazwa.trim()} — ` : '';
  return `${prefiks}${tresc.trim()}`;
}
