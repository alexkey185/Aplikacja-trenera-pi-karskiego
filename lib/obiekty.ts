// ═══════════════════════════════════════════════════════════════
// OBIEKTY SPORTOWE DRUŻYNY (`public.obiekty`)
//
// Czysta logika bez bazy i bez `server-only`, żeby dała się pokryć testami
// jednostkowymi:
//   * `posortujObiekty` — obiekt domowy na górze, potem alfabetycznie,
//   * `filtrujObiekty` — podpowiedzi w comboxie formularza wydarzenia,
//   * `rozwiazMiejsceWydarzenia` — jedyne miejsce, które decyduje, co idzie
//     do `treningi.obiekt_id` i `treningi.miejsce`.
// ═══════════════════════════════════════════════════════════════

/** Limity zgodne z `CHECK`-ami w migracji `20270101140000_obiekty.sql`. */
export const OBIEKT_NAZWA_MIN = 2;
export const OBIEKT_NAZWA_MAX = 80;
export const OBIEKT_ADRES_MAX = 200;
export const OBIEKT_MAPS_URL_MAX = 500;
export const OBIEKT_NOTATKI_MAX = 500;

/** Minimalny zestaw pól do listy wyboru w formularzu wydarzenia. */
export type ObiektDoWyboru = {
  id: string;
  nazwa: string;
  adres: string | null;
  czy_domowy: boolean;
  /** Link do pinezki Google Maps (opcjonalny — z bazy obiektów). */
  maps_url?: string | null;
};

/** Pełny wiersz `public.obiekty` (widok zarządzania kierownika). */
export type ObiektWiersz = ObiektDoWyboru & {
  notatki: string | null;
  druzyna_id: string;
};

/** Obiekt domowy najpierw, dalej alfabetycznie po polsku. */
export function posortujObiekty<T extends { nazwa: string; czy_domowy: boolean }>(obiekty: T[]): T[] {
  return [...obiekty].sort((a, b) => {
    if (a.czy_domowy !== b.czy_domowy) return a.czy_domowy ? -1 : 1;
    return a.nazwa.localeCompare(b.nazwa, 'pl', { sensitivity: 'base' });
  });
}

/**
 * Wersja bez znaków diakrytycznych i wielkości liter — „orlik” ma znaleźć
 * „Boisko Orlik”, a „zoliborz” — „Żoliborz”.
 */
function zlozDoPorownania(tekst: string): string {
  return tekst
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();
}

/**
 * Podpowiedzi do comboboxa: po nazwie ALBO adresie. Pusta fraza = cała lista
 * (posortowana), więc kliknięcie w pole od razu pokazuje obiekty drużyny.
 */
export function filtrujObiekty(obiekty: ObiektDoWyboru[], fraza: string): ObiektDoWyboru[] {
  const szukane = zlozDoPorownania(fraza);
  if (!szukane) return posortujObiekty(obiekty);
  return posortujObiekty(
    obiekty.filter(
      (o) =>
        zlozDoPorownania(o.nazwa).includes(szukane) ||
        (o.adres ? zlozDoPorownania(o.adres).includes(szukane) : false),
    ),
  );
}

/** Stan pola „Miejsce” w formularzu wydarzenia. */
export type StanMiejsca = { tekst: string; obiektId: string | null };

/**
 * Wybór obiektu z listy: do bazy idzie `obiekt_id` ORAZ kanoniczna nazwa
 * obiektu w `miejsce` (dzięki temu stary widok, który zna tylko `miejsce`,
 * nadal pokazuje poprawną nazwę).
 */
export function wybierzObiekt(obiekt: Pick<ObiektDoWyboru, 'id' | 'nazwa'>): StanMiejsca {
  return { tekst: obiekt.nazwa, obiektId: obiekt.id };
}

/**
 * Ręczna edycja tekstu **zawsze** zeruje `obiekt_id`. Inaczej do bazy poszłaby
 * sprzeczna para (stary obiekt, nowy tekst) i po zmianie nazwy obiektu przez
 * kierownika wydarzenie „wróciłoby” do starej nazwy.
 */
export function wpiszMiejsce(tekst: string): StanMiejsca {
  return { tekst, obiektId: null };
}

/** „×” w polu — czyści i tekst, i powiązanie z obiektem. */
export function wyczyscMiejsce(): StanMiejsca {
  return { tekst: '', obiektId: null };
}

export type WynikMiejsca =
  | { ok: true; obiekt_id: string | null; miejsce: string | null }
  | { ok: false; blad: string };

/**
 * Ustala parę (`obiekt_id`, `miejsce`) zapisywaną w wydarzeniu.
 *
 *  - bez `obiekt_id` → `obiekt_id = null` i dokładnie ten tekst, który wpisał
 *    człowiek (pusty = `null`),
 *  - z `obiekt_id` → obiekt musi należeć do drużyny wydarzenia (inaczej błąd),
 *    a `miejsce` bierze kanoniczną nazwę obiektu — nie to, co akurat zostało
 *    w polu tekstowym.
 */
export function rozwiazMiejsceWydarzenia(params: {
  obiektId?: string | null;
  obiekt?: { id: string; nazwa: string; druzyna_id: string } | null;
  miejsce?: string | null;
  druzynaId: string;
}): WynikMiejsca {
  const obiektId = params.obiektId?.trim() || null;
  const miejsce = params.miejsce?.trim() || null;

  if (!obiektId) return { ok: true, obiekt_id: null, miejsce };

  const obiekt = params.obiekt ?? null;
  if (!obiekt || obiekt.id !== obiektId || obiekt.druzyna_id !== params.druzynaId) {
    return { ok: false, blad: 'Wybrany obiekt nie należy do tej drużyny.' };
  }

  return { ok: true, obiekt_id: obiekt.id, miejsce: obiekt.nazwa };
}
