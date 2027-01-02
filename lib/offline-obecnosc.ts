'use client';

/**
 * Kolejka obecności zapisanych bez internetu.
 *
 * Strona obecności jest już otwarta, gdy trener wchodzi w strefę bez zasięgu.
 * Serwer Action wtedy rzuca wyjątek sieci, a bez kolejki tapnięcie wracałoby
 * do poprzedniego stanu — czyli trener traciłby pracę wykonaną na boisku.
 *
 * Zakres jest świadomie wąski:
 *  • tylko `zapiszJednaObecnosc` i `usunObecnosc`,
 *  • jedna operacja na parę (trening, zawodnik) — późniejsze tapnięcie
 *    zastępuje wcześniejsze, tak jak w UI,
 *  • RPC jest idempotentne, więc ponowne wysłanie po utraconej odpowiedzi
 *    jest bezpieczne.
 *
 * Kolejka leży w `localStorage`, bo jest mała i musi przetrwać zamknięcie
 * karty. Przy wylogowaniu czyścimy ją (`WylogujButton`), żeby na wspólnym
 * telefonie nie wysłać cudzych wpisów po zalogowaniu innego trenera.
 */

export type StatusObecnosci = 'obecny' | 'nieobecny' | 'spozniony' | 'usprawiedliwiony';

export type OperacjaObecnosci = {
  id: string;
  treningId: number;
  zawodnikId: number;
  /** `null` = cofnięcie wpisu trenera (`usunObecnosc`). */
  status: StatusObecnosci | null;
  createdAt: number;
};

export type WynikWysylki = {
  wyslane: number;
  odrzucone: number;
  zostalo: number;
};

const KLUCZ = 'talent-outbox-obecnosc-v1';
const LIMIT = 200;

let wysylkaWToku: Promise<WynikWysylki> | null = null;

function nowyId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function czyOperacja(value: unknown): value is OperacjaObecnosci {
  if (!value || typeof value !== 'object') return false;
  const op = value as Partial<OperacjaObecnosci>;
  return (
    typeof op.id === 'string' &&
    Number.isInteger(op.treningId) &&
    Number.isInteger(op.zawodnikId) &&
    (op.status === null ||
      op.status === 'obecny' ||
      op.status === 'nieobecny' ||
      op.status === 'spozniony' ||
      op.status === 'usprawiedliwiony') &&
    typeof op.createdAt === 'number'
  );
}

/**
 * Zdarzenie na `window` wysyłane po każdej zmianie kolejki.
 *
 * Kolejka żyje w `localStorage`, czyli poza Reactem — komponent obecności
 * czyta jej długość migawką (`useSyncExternalStore`), więc musi wiedzieć,
 * kiedy migawka się zmieniła. Wcześniej robił to ręcznym `setState` po każdym
 * zapisie, co łamało regułę `react-hooks/set-state-in-effect` przy odczycie
 * kolejki na montażu formularza (patrz `ObecnoscForm`).
 */
const ZDARZENIE_KOLEJKI = 'talent:outbox-obecnosc';

function powiadomOOZmianieKolejki(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new Event(ZDARZENIE_KOLEJKI));
}

/**
 * Subskrypcja zmian kolejki dla `useSyncExternalStore` (bez `useEffect`).
 * Zwraca funkcję odsubskrybowania — wymóg `useSyncExternalStore`.
 */
export function subskrybujKolejke(powiadom: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  window.addEventListener(ZDARZENIE_KOLEJKI, powiadom);
  return () => window.removeEventListener(ZDARZENIE_KOLEJKI, powiadom);
}

function odczyt(): OperacjaObecnosci[] {
  if (typeof window === 'undefined') return [];
  try {
    const surowe = window.localStorage.getItem(KLUCZ);
    if (!surowe) return [];
    const dane: unknown = JSON.parse(surowe);
    return Array.isArray(dane) ? dane.filter(czyOperacja) : [];
  } catch {
    return [];
  }
}

function zapis(operacje: readonly OperacjaObecnosci[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KLUCZ, JSON.stringify(operacje.slice(-LIMIT)));
  } catch {
    // Prywatny tryb Safari / pełny storage: nie blokujemy tapnięcia.
    // W najgorszym razie użytkownik straci wpis, ale UI nie padnie.
  }
  powiadomOOZmianieKolejki();
}

export function pobierzOperacje(): OperacjaObecnosci[] {
  return odczyt().sort((a, b) => a.createdAt - b.createdAt);
}

export function pobierzLiczbeOperacji(): number {
  return odczyt().length;
}

/**
 * Dopisuje operację, zastępując wcześniejszą dla tej samej pary
 * (trening, zawodnik). Dzięki temu kolejka nie rośnie przy każdym poprawieniu
 * pomyłki, a po powrocie sieci wygrywa ostatnia decyzja trenera.
 */
export function dodajOperacje(
  operacja: Omit<OperacjaObecnosci, 'id' | 'createdAt'>,
): OperacjaObecnosci {
  const nowa: OperacjaObecnosci = {
    ...operacja,
    id: nowyId(),
    createdAt: Date.now(),
  };
  const bezStarych = odczyt().filter(
    (op) => op.treningId !== operacja.treningId || op.zawodnikId !== operacja.zawodnikId,
  );
  zapis([...bezStarych, nowa]);
  return nowa;
}

export function usunOperacje(id: string): void {
  zapis(odczyt().filter((op) => op.id !== id));
}

export function wyczyscKolejke(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KLUCZ);
  } catch {
    // Nic do zrobienia — i tak nie ma danych do wysłania.
  }
  powiadomOOZmianieKolejki();
}

/**
 * Czy wyjątek wygląda na brak sieci, a nie na odrzucenie danych przez serwer?
 *
 * `navigator.onLine === false` to najpewniejszy sygnał. Gdy przeglądarka
 * twierdzi, że jest online (np. Wi-Fi bez internetu), zostaje komunikat
 * `fetch`/`Failed to fetch` — tylko wtedy warto trzymać operację w kolejce.
 * Błędu walidacji („Nieprawidłowy status”) nie chcemy powtarzać w nieskończoność.
 */
export function czyBladSieci(blad: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const komunikat = blad instanceof Error ? blad.message : String(blad);
  return /failed to fetch|fetch failed|network|internet|load failed|timed out/i.test(komunikat);
}

/**
 * Wysyła kolejkę po kolei. Zatrzymuje się na pierwszym błędzie sieci, żeby nie
 * zamieniać kolejności operacji; błąd merytoryczny usuwa operację z kolejki,
 * bo ponawianie go nigdy nie pomoże.
 *
 * Wspólny `wysylkaWToku` chroni przed podwójnym wysłaniem z mountu i zdarzenia
 * `online` (albo z podwójnego efektu w Strict Mode).
 */
export function wyslijKolejke(
  wykonaj: (operacja: OperacjaObecnosci) => Promise<void>,
): Promise<WynikWysylki> {
  if (wysylkaWToku) return wysylkaWToku;

  wysylkaWToku = (async () => {
    let wyslane = 0;
    let odrzucone = 0;

    for (const operacja of pobierzOperacje()) {
      try {
        await wykonaj(operacja);
        usunOperacje(operacja.id);
        wyslane += 1;
      } catch (blad) {
        if (czyBladSieci(blad)) break;
        usunOperacje(operacja.id);
        odrzucone += 1;
      }
    }

    return { wyslane, odrzucone, zostalo: pobierzLiczbeOperacji() };
  })().finally(() => {
    wysylkaWToku = null;
  });

  return wysylkaWToku;
}
