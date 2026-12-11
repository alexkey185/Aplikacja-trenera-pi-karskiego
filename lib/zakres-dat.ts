/**
 * Wybór zakresu dni (od – do) w jednym kalendarzu.
 *
 * Formularz okresu wolnego miał DWIE osobne kontrolki z własnym kalendarzem:
 * trener klikał „Od”, wybierał dzień, zamykał panel, klikał „Do” i wybierał
 * drugi dzień. Na telefonie panel potrafił wylądować na środku formularza
 * i zasłonić pola, a po wybraniu daty nie było widać, jaki zakres powstał.
 *
 * Stąd reguły w jednym miejscu (czysta logika, testowana w Node):
 *  • pierwsze dotknięcie dnia zawsze zaczyna nowy zakres,
 *  • drugie — domyka go, jeśli wypada w tym samym dniu albo później,
 *  • dotknięcie dnia PRZED początkiem zaczyna nowy zakres od tego dnia
 *    (tak zachowuje się Booking/Google — bez cofania bieżącego wyboru
 *    „na siłę” w zakres odwrócony).
 */
import { isValidISO, parseISO } from './dates';

export type Zakres = {
  /** Pierwszy dzień zakresu (`YYYY-MM-DD`) albo `''`, gdy jeszcze nic nie wybrano. */
  od: string;
  /** Ostatni dzień zakresu (`YYYY-MM-DD`); `''` = wybrano dopiero początek. */
  doDnia: string;
};

/** Czy zakres ma już oba końce (czy da się go zapisać). */
export function czyZakresGotowy(zakres: Zakres): boolean {
  return Boolean(zakres.od) && Boolean(zakres.doDnia);
}

/**
 * Reakcja na dotknięcie dnia w kalendarzu.
 *
 * Zakres gotowy → dotknięcie zaczyna nowy (od tego dnia).
 * Zakres w trakcie (jest tylko początek):
 *  • dzień ≥ początek → domyka zakres (ten sam dzień = przerwa jednodniowa),
 *  • dzień < początek → nowy początek, koniec wyczyszczony.
 */
export function klikDnia(zakres: Zakres, iso: string): Zakres {
  if (!zakres.od || zakres.doDnia) return { od: iso, doDnia: '' };
  if (iso < zakres.od) return { od: iso, doDnia: '' };
  return { od: zakres.od, doDnia: iso };
}

/**
 * Zakres „do zapisania”: brak końca znaczy przerwa jednodniowa, brak obu dat —
 * dzisiejszy dzień. Dzięki temu zamknięcie kalendarza nigdy nie zostawia
 * formularza z pustym polem, którego serwer by nie przyjął.
 */
export function domknijZakres(zakres: Zakres, dzis: string): Zakres {
  if (!zakres.od) return { od: dzis, doDnia: dzis };
  if (!zakres.doDnia) return { od: zakres.od, doDnia: zakres.od };
  return zakres;
}

/** Czy `iso` wpada w zakres (oba końce włącznie). */
export function czyWZakresie(zakres: Zakres, iso: string): boolean {
  if (!czyZakresGotowy(zakres)) return false;
  return iso >= zakres.od && iso <= zakres.doDnia;
}

/** Czy `iso` jest początkiem albo końcem zakresu (rysowane mocniejszym tłem). */
export function czyBrzegZakresu(zakres: Zakres, iso: string): boolean {
  return Boolean(zakres.od && iso === zakres.od) || Boolean(zakres.doDnia && iso === zakres.doDnia);
}

/**
 * Liczba dni w zakresie (oba końce włącznie). Liczymy w UTC, bo przejście
 * na czas zimowy potrafi skrócić dobę do 23 godzin i „wyskoczyć” o pół dnia.
 */
export function dniZakresu(zakres: Zakres): number {
  if (!czyZakresGotowy(zakres)) return 1;
  if (!isValidISO(zakres.od) || !isValidISO(zakres.doDnia)) return 1;

  const od = parseISO(zakres.od);
  const doDnia = parseISO(zakres.doDnia);
  const ms =
    Date.UTC(doDnia.getFullYear(), doDnia.getMonth(), doDnia.getDate()) -
    Date.UTC(od.getFullYear(), od.getMonth(), od.getDate());

  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

/**
 * Odmiana liczebnika: „1 dzień”, „3 dni”, „22 dni”, „25 dni”.
 * (Polska reguła: tylko końcówka 2–4 poza nastekami bierze „dni”/„dzień” —
 * a dla „dni” formy są takie same dla reszty, więc wystarczy `1` vs resztę.)
 */
export function opisDni(liczba: number): string {
  return liczba === 1 ? '1 dzień' : `${liczba} dni`;
}
