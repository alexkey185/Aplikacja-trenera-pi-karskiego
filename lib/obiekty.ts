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

// ── Lista w zakładce „Obiekty” modułu Klub ────────────────────────────────────

/** Wartość filtra „wszystkie zarządzane drużyny”. */
export const FILTR_OBIEKTOW_WSZYSTKIE = 'wszystkie';

/**
 * `?druzyna=` z adresu → filtr listy obiektów.
 *
 * Skrót „Zarządzaj obiektami →” z formularza wydarzenia niesie
 * `/klub?tab=obiekty&druzyna=<uuid>`. Id drużyny, której użytkownik nie
 * zarządza (obca, usunięta, śmieć w URL), jest ignorowane — lista pokazuje
 * wtedy wszystkie zarządzane drużyny, a nie pustkę ani cudze obiekty.
 */
export function normalizujFiltrObiektow(
  wartosc: string | string[] | null | undefined,
  zarzadzaneIds: readonly string[],
): string {
  const v = Array.isArray(wartosc) ? wartosc[0] : wartosc;
  return typeof v === 'string' && zarzadzaneIds.includes(v) ? v : FILTR_OBIEKTOW_WSZYSTKIE;
}

/**
 * Obiekty wybranej drużyny (albo wszystkie zarządzane) — obiekt domowy na
 * górze, potem alfabetycznie. Kolejność zespołów nie ma znaczenia: w widoku
 * „wszystkie zarządzane” i tak widać przy każdym obiekcie jego drużynę.
 */
export function filtrujObiektyDruzyny<
  T extends { druzyna_id: string; nazwa: string; czy_domowy: boolean },
>(obiekty: readonly T[], filtr: string): T[] {
  const wybrane =
    filtr === FILTR_OBIEKTOW_WSZYSTKIE
      ? [...obiekty]
      : obiekty.filter((obiekt) => obiekt.druzyna_id === filtr);
  return posortujObiekty(wybrane);
}

// ── Masowe dodawanie obiektu do wielu drużyn ──────────────────────────────────

/** Komunikat dla duplikatu nazwy w obrębie jednej drużyny (indeks `23505`). */
export const KOMUNIKAT_DUPLIKATU_OBIEKTU = 'Obiekt o takiej nazwie już istnieje w tej drużynie.';

export type WynikDodawaniaObiektu =
  | { ok: true; message: string; dodano: number; pominieto: number }
  | { ok: false; error: string };

function odmianaDruzyn(liczba: number): string {
  return liczba === 1 ? 'drużyny' : 'drużyn';
}

/**
 * Podsumowanie masowego dodawania obiektu (jedna nazwa → wiele drużyn).
 *
 * Unikalny indeks `(druzyna_id, lower(trim(nazwa)))` sprawia, że ta sama nazwa
 * może istnieć w kilku drużynach, ale w każdej tylko raz. Dlatego:
 *  - nic nie weszło i wybrano jedną drużynę → zwykły błąd duplikatu,
 *  - nic nie weszło i wybrano wiele drużyn → błąd „istnieje już we wszystkich”,
 *  - część weszła → sukces z licznikami (ile dodano, ile pominięto).
 */
export function podsumujDodawanieObiektu({
  dodano,
  pominieto,
}: {
  dodano: number;
  pominieto: number;
}): WynikDodawaniaObiektu {
  if (dodano <= 0) {
    if (pominieto <= 1) return { ok: false, error: KOMUNIKAT_DUPLIKATU_OBIEKTU };
    return {
      ok: false,
      error: `Obiekt o takiej nazwie istnieje już we wszystkich wybranych drużynach (${pominieto}).`,
    };
  }

  const message =
    pominieto === 0
      ? dodano === 1
        ? 'Obiekt dodany.'
        : `Obiekt dodany do ${dodano} ${odmianaDruzyn(dodano)}.`
      : `Obiekt dodany do ${dodano} ${odmianaDruzyn(dodano)}, pominięto ${pominieto} (taka nazwa już istnieje).`;

  return { ok: true, message, dodano, pominieto };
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
