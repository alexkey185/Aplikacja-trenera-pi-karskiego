/**
 * Okresy wolne od treningów (np. wakacje, ferie, przerwa świąteczna).
 *
 * To osobny byt niż wydarzenie: trener zaznacza zakres dni, w których drużyna
 * nie trenuje, i kalendarz maluje go na pomarańczowo — żeby nie planować
 * zajęć „w środku wakacji” i żeby statystyki nie wyglądały na zaniżone.
 *
 * Rekord trzyma jedna drużyna (`druzyna_id NOT NULL`), więc przerwa „dla
 * wszystkich drużyn” to u nas kilka wierszy z tą samą nazwą i zakresem.
 * `grupujOkresy` składa je z powrotem w jedną pozycję listy, a kalendarz
 * pokazuje wyłącznie przerwy drużyny wybranej w przełączniku.
 */
import { formatDisplay, isValidISO } from './dates';

export type OkresWolny = {
  id: string;
  druzyna_id: string;
  nazwa: string;
  /** Pierwszy dzień okresu (`YYYY-MM-DD`). */
  od: string;
  /** Ostatni dzień okresu (`YYYY-MM-DD`, włącznie). */
  do_dnia: string;
};

/** Czy zakres dat jest poprawny (obie daty ISO i koniec nie przed początkiem). */
export function czyZakresPoprawny(od: string, doDnia: string): boolean {
  return isValidISO(od) && isValidISO(doDnia) && doDnia >= od;
}

/** Okres, w który wpada dana data, albo `null`. */
export function okresDlaDnia(iso: string, okresy: readonly OkresWolny[]): OkresWolny | null {
  // Daty w formacie ISO porównują się leksykograficznie tak jak chronologicznie.
  return okresy.find((okres) => iso >= okres.od && iso <= okres.do_dnia) ?? null;
}

/**
 * Okresy wolne wybranej drużyny (`null` = wszystkie przypisane trenerowi).
 *
 * Ten sam filtr co `wydarzeniaDruzyny` w kalendarzu: po tapnięciu pigułki
 * `2014` pomarańczowe zaznaczenia w siatce, licznik przy palmie, lista
 * w panelu okresów i baner w panelu dnia dotyczą wyłącznie tej drużyny.
 */
export function okresyDruzyny(
  okresy: readonly OkresWolny[],
  filtr: string | null,
): readonly OkresWolny[] {
  if (filtr === null) return okresy;
  return okresy.filter((okres) => okres.druzyna_id === filtr);
}

/** Sortowanie po dacie startu — lista okresów ma być przewidywalna. */
export function sortujOkresy(okresy: readonly OkresWolny[]): OkresWolny[] {
  return [...okresy].sort((a, b) => a.od.localeCompare(b.od) || a.nazwa.localeCompare(b.nazwa));
}

/** „01.07.2026 – 31.08.2026” — jedna data, gdy okres jest jednodniowy. */
export function opisZakresu(od: string, doDnia: string): string {
  if (od === doDnia) return formatDisplay(od);
  return `${formatDisplay(od)} – ${formatDisplay(doDnia)}`;
}

/** Minimalny kształt drużyny potrzebny do etykiet na liście okresów. */
export type DruzynaSkrot = { id: string; nazwa: string };

/**
 * Jedna przerwa widziana przez trenera = JEDEN wpis na liście, choć w bazie
 * stoi po wierszu na drużynę (`okresy_wolne` ma `druzyna_id NOT NULL`, a RLS
 * pilnuje dostępu per drużyna — dokładanie tabeli łączącej wymagałoby migracji
 * i przepisania polityk).
 *
 * Grupujemy więc po nazwie i zakresie: „Wakacje 2026 · 01.07–31.08” to jedna
 * pozycja, która mówi, których drużyn dotyczy. Usunięcie kasuje wszystkie
 * wiersze grupy, żeby nie zostawały sieroce przerwy w innych drużynach.
 */
export type GrupaOkresow = {
  /** Klucz grupy — nazwa + zakres, czyli dokładnie to, co widać na liście. */
  klucz: string;
  nazwa: string;
  od: string;
  do_dnia: string;
  /** Wiersze `okresy_wolne` należące do tej przerwy (po jednym na drużynę). */
  ids: string[];
  /** Drużyny, do których przerwa została przypisana. */
  druzynyIds: string[];
};

/** Sklejenie wierszy w przerwy: po nazwie i zakresie, posortowane po dacie. */
export function grupujOkresy(okresy: readonly OkresWolny[]): GrupaOkresow[] {
  const grupy = new Map<string, GrupaOkresow>();

  for (const okres of okresy) {
    const klucz = `${okres.nazwa}\u0000${okres.od}\u0000${okres.do_dnia}`;
    const grupa = grupy.get(klucz);
    if (grupa) {
      grupa.ids.push(okres.id);
      if (!grupa.druzynyIds.includes(okres.druzyna_id)) grupa.druzynyIds.push(okres.druzyna_id);
      continue;
    }
    grupy.set(klucz, {
      klucz,
      nazwa: okres.nazwa,
      od: okres.od,
      do_dnia: okres.do_dnia,
      ids: [okres.id],
      druzynyIds: [okres.druzyna_id],
    });
  }

  return [...grupy.values()].sort(
    (a, b) => a.od.localeCompare(b.od) || a.nazwa.localeCompare(b.nazwa),
  );
}

/**
 * Podpis drużyn pod przerwą: „Wszystkie drużyny”, gdy okres obejmuje całą
 * listę, inaczej nazwy (dwie pierwsze + „+N”, żeby nie rozepchnąć wiersza).
 */
export function etykietaDruzyn(
  druzynyIds: readonly string[],
  druzyny: readonly DruzynaSkrot[],
): string {
  if (druzyny.length === 0) return '';
  const wybrane = new Set(druzynyIds);
  if (druzyny.every((druzyna) => wybrane.has(druzyna.id))) return 'Wszystkie drużyny';

  const nazwy = druzyny.filter((druzyna) => wybrane.has(druzyna.id)).map((druzyna) => druzyna.nazwa);
  if (nazwy.length === 0) return 'Drużyna';
  if (nazwy.length <= 2) return nazwy.join(', ');
  return `${nazwy.slice(0, 2).join(', ')} +${nazwy.length - 2}`;
}

