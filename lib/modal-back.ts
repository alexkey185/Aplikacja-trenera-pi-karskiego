'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Obsługa systemowego „wstecz” dla okien i arkuszy.
 *
 * Android nie zamyka modala sterowanego wyłącznie stanem Reacta — gest/klawisz
 * wstecz przenosi historię przeglądarki o krok w tył, czyli najczęściej na
 * poprzednią trasę. Efekt: trener na `/kalendarz` otwiera dzień, naciska
 * „wstecz” i ląduje na `/dashboard`, zamiast wrócić do kalendarza.
 *
 * Rozwiązanie jest klasyczne: przy otwarciu dokładamy wpis historii, a
 * `popstate` zamyka okno. Ważne, żeby przy zamykaniu przyciskiem X **usunąć
 * ten wpis** (`history.back()`), inaczej po zamknięciu zostaje martwy krok
 * w historii i jedno „wstecz” nic nie robi.
 *
 * Dlaczego stos, a nie hook per okno: `ConfirmDialog` potrafi otworzyć się nad
 * `ModalDnia`, a `DatePicker` nad formularzem w modalu. Każde okno ma własny
 * wpis historii, ale tylko wierzchnie reaguje na „wstecz”. Bez wspólnego stosu
 * jedno `popstate` zamknęłoby wszystkie warstwy naraz.
 */

type Warstwa = {
  id: number;
  zamknij: () => void;
  /** Czy nasz wpis historii nadal istnieje. */
  wpis: boolean;
  /** Zabezpieczenie przed podwójnym `history.back()` z dwóch tapnięć. */
  zamykana: boolean;
  /** Ścieżka w chwili otwarcia — po nawigacji nie cofamy już historii. */
  sciezka: string;
  /**
   * Odroczony cleanup efektu. React Strict Mode w dev montuje efekt dwa razy:
   * bez odroczenia pierwszy cleanup natychmiast cofał wpis historii i modal
   * zostawał bez warstwy. Timer jest anulowany przy ponownym montowaniu.
   */
  sprzatanie?: number;
};

const ZNACZNIK = '__talentWarstwa';
const stos: Warstwa[] = [];
let nastepneId = 0;
let nasluchWlaczony = false;
/** Liczba `popstate`, które wywołaliśmy sami zamykając okno przyciskiem. */
let ignorowanePop = 0;

function naPopstate() {
  if (ignorowanePop > 0) {
    ignorowanePop -= 1;
    return;
  }

  const wierzch = stos[stos.length - 1];
  if (!wierzch) return;

  wierzch.wpis = false;
  stos.pop();
  wierzch.zamknij();
}

function wlaczNasluch() {
  if (nasluchWlaczony) return;
  window.addEventListener('popstate', naPopstate);
  nasluchWlaczony = true;
}

function wylaczNasluch() {
  if (!nasluchWlaczony || stos.length > 0) return;
  window.removeEventListener('popstate', naPopstate);
  nasluchWlaczony = false;
}

function czyNaszWpis(id: number): boolean {
  return Boolean(
    history.state &&
      typeof history.state === 'object' &&
      (history.state as Record<string, unknown>)[ZNACZNIK] === id,
  );
}

function dodaj(zamknij: () => void): Warstwa {
  const warstwa: Warstwa = {
    id: (nastepneId += 1),
    zamknij,
    wpis: true,
    zamykana: false,
    sciezka: window.location.pathname,
  };
  stos.push(warstwa);

  try {
    history.pushState(
      { ...(history.state ?? {}), [ZNACZNIK]: warstwa.id },
      '',
      window.location.href,
    );
  } catch {
    // Historia bywa zablokowana (np. sandbox iframe). Wtedy okno dalej
    // działa przyciskami i Escape — brak wpisu nie może wywrócić widoku.
    warstwa.wpis = false;
  }

  wlaczNasluch();
  return warstwa;
}

function usun(warstwa: Warstwa) {
  const indeks = stos.indexOf(warstwa);
  if (indeks === -1) return;

  const bylNaWierzchu = indeks === stos.length - 1;
  stos.splice(indeks, 1);

  // Wpis usuwamy z historii tylko wtedy, gdy to naprawdę nasz wpis i nadal
  // jesteśmy na stronie, na której okno otwarto. Po nawigacji Next zdążył
  // podmienić stan historii; `history.back()` cofnęłoby wtedy użytkownika
  // o stronę, czego nikt nie kliknął.
  if (
    bylNaWierzchu &&
    warstwa.wpis &&
    warstwa.sciezka === window.location.pathname &&
    czyNaszWpis(warstwa.id)
  ) {
    warstwa.wpis = false;
    ignorowanePop += 1;
    history.back();

    // Gdyby przeglądarka nie wysłała `popstate` (np. anulowana nawigacja),
    // licznik nie może zostać dodatni na zawsze — kolejny gest wstecz
    // zostałby bez powodu zignorowany.
    window.setTimeout(() => {
      if (ignorowanePop > 0) ignorowanePop -= 1;
    }, 1000);
  }

  wylaczNasluch();
}

export function useModalBack({
  otwarty,
  onZamknij,
}: {
  /** Czy warstwa jest widoczna. `false` nie dotyka historii. */
  otwarty: boolean;
  /** Zamknięcie okna — wołane przez „wstecz” i przez przyciski w UI. */
  onZamknij: () => void;
}) {
  const zamknijRef = useRef(onZamknij);
  const warstwaRef = useRef<Warstwa | null>(null);

  useEffect(() => {
    zamknijRef.current = onZamknij;
  }, [onZamknij]);

  useEffect(() => {
    if (!otwarty) return;

    // Strict Mode: drugi przebieg efektu ma dostać tę samą warstwę, a nie
    // dokładać drugi wpis historii obok właśnie wycofywanego.
    if (!warstwaRef.current) {
      warstwaRef.current = dodaj(() => zamknijRef.current());
    }
    const warstwa = warstwaRef.current;

    if (warstwa.sprzatanie !== undefined) {
      window.clearTimeout(warstwa.sprzatanie);
      warstwa.sprzatanie = undefined;
    }

    return () => {
      // Cleanup po prawdziwym zamknięciu/unmountcie ma sprzątnąć wpis, ale
      // dopiero po zakończeniu bieżącego commita. Strict Mode zdąży wtedy
      // ponownie zamontować efekt i anulować ten timer.
      warstwa.sprzatanie = window.setTimeout(() => {
        if (warstwaRef.current !== warstwa) return;
        warstwaRef.current = null;
        usun(warstwa);
      }, 0);
    };
  }, [otwarty]);

  /**
   * Zamknięcie z UI. Gdy warstwa jest na wierzchu, idziemy przez
   * `history.back()` — dzięki temu wpis znika i `popstate` robi dokładnie to
   * samo, co gest systemowy. Dla warstwy pod spodem nie ma czego cofać,
   * więc zamykamy ją bezpośrednio.
   */
  return useCallback(() => {
    const warstwa = warstwaRef.current;

    if (!warstwa) {
      zamknijRef.current();
      return;
    }

    if (warstwa.zamykana) return;

    if (stos[stos.length - 1] === warstwa && warstwa.wpis && czyNaszWpis(warstwa.id)) {
      warstwa.zamykana = true;
      history.back();

      // Awaryjnie domykamy stan, jeśli przeglądarka nie odda `popstate`.
      window.setTimeout(() => {
        if (!warstwa.wpis) return;
        warstwa.wpis = false;
        usun(warstwa);
        zamknijRef.current();
      }, 400);
      return;
    }

    usun(warstwa);
    zamknijRef.current();
  }, []);
}
