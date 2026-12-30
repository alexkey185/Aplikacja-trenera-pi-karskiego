'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, MoreHorizontal, X } from 'lucide-react';

import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';
import { pozycjeArkuszaWiecej, type WlasciwosciNawigacjiMobilnej } from './dane';

/**
 * Piąta pozycja pływającej kapsuły („Więcej”) i arkusz z sekcjami, które nie
 * mieszczą się w pasku: Sezon, Drużyny, Ustawienia (i Klub dla kierownika —
 * `pozycjeArkuszaWiecej()`).
 *
 * Wcześniej piątą zakładką były Ustawienia, a Sezon i Drużyny nie miały na
 * telefonie żadnego wejścia poza Pulpitem. Przycisk wygląda 1:1 jak pozostałe
 * zakładki (48 px celu, ikona 18 px, podpis 12 px z globalnego limitu
 * czytelności), więc kapsuła nadal ma 62 px wysokości i `grid-cols-5`.
 *
 * Warstwy (portal do `document.body`, więc poza kontekstem stosu `<nav>`):
 *  - tło `fixed inset-0 z-[55]` — nad kapsułą (`z-40`), pod arkuszem,
 *  - arkusz `pointer-events-none fixed … z-[70]` z panelem `pointer-events-auto`
 *    — nad tłem i nad modalami `z-[60]`, pod dialogami `z-[100]`.
 *
 * Arkusz stoi NAD kapsułą (`bottom-[calc(var(--nav-bottom)+4.75rem)]`), a nie
 * przy samej krawędzi ekranu: ostatnia pozycja („Ustawienia”) nie chowa się pod
 * paskiem przeglądarki ani Home Indicatorem, a kapsuła zostaje widoczna.
 * Wysokość ogranicza `max-h-[85dvh]`, a lista przewija się wewnątrz
 * (`overflow-y-auto overscroll-contain`), więc na niskich ekranach każda
 * pozycja jest osiągalna.
 *
 * WAŻNE: mimo portalu arkusz jest dzieckiem `<nav>` w drzewie REACTA, więc jego
 * zdarzenia bąbelkują do handlerów kapsuły. `kapsula.ts` odcina je bramką
 * `zdarzenieZKapsuly()` — bez niej tapnięcie pozycji było przepinane na
 * najbliższą zakładkę kapsuły i kończyło się nawigacją na złą trasę.
 */
export const ID_ARKUSZA_WIECEJ = 'mobile-more-sheet';

/**
 * Właściwości arkusza: wspólne z kapsułą (`WlasciwosciNawigacjiMobilnej`) plus
 * ref, przez który arkusz oddaje kapsule funkcję zamykającą.
 *
 * Ref jest potrzebny, bo arkusz jest dzieckiem kapsuły w drzewie REACTA
 * (mimo portalu do `document.body`) — dzięki niemu tapnięcie PULPITU, KADRY,
 * PLANU albo DANYCH domyka menu jawnie, zamiast liczyć tylko na to, że zmiana
 * ścieżki zgasi porównanie `otwarteNaSciezce === sciezka`.
 */
export type WlasciwosciPozycjiWiecej = WlasciwosciNawigacjiMobilnej & {
  /**
   * Miejsce, w którym arkusz zapisuje `zamknijStan` (albo `null` po
   * odmontowaniu). Nazwa kończy się na `Ref` — reguła
   * `react-hooks/immutability` pozwala modyfikować tylko refy o takiej nazwie.
   */
  zamknijArkuszRef: RefObject<(() => void) | null>;
};

export function PozycjaWiecej({
  aktywnaPozycja,
  wybierz,
  pokazKlub,
  zamknijArkuszRef,
}: WlasciwosciPozycjiWiecej) {
  const sciezka = usePathname();
  const zamontowany = useMounted();
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);
  // Klub tylko dla kierownika — ta sama flaga, którą sidebar filtruje
  // `NAV_GROUPS` (`BottomNav`), więc oba miejsca nie mogą się rozjechać.
  const pozycje = pozycjeArkuszaWiecej(pokazKlub);

  // Arkusz jest otwarty tylko na ścieżce, na której go otwarto. Po nawigacji
  // `sciezka` się zmienia, więc arkusz znika sam — bez zamykania go w
  // `onPointerDown` (to odmontowywałoby arkusz przed `click` i gubiło
  // nawigację). Dzięki temu `useModalBack` (cleanup `usun()`) widzi inną
  // ścieżkę i nie woła `history.back()`, które cofałoby przejście do wybranej
  // sekcji. Wyjątek: tapnięcie pozycji bieżącej trasy (`if (aktywna)`) — wtedy
  // ścieżka się nie zmieni, więc arkusz domyka się ręcznie w `onClick`.
  const [otwarteNaSciezce, setOtwarteNaSciezce] = useState<string | null>(null);
  const otwarte = otwarteNaSciezce === sciezka;
  const zamknijStan = useCallback(() => setOtwarteNaSciezce(null), []);
  const przelacz = () =>
    setOtwarteNaSciezce((poprzednia) => (poprzednia === sciezka ? null : sciezka));

  // Znacznik otwarcia jest ważny WYŁĄCZNIE na ścieżce, na której arkusz
  // otwarto, więc po przejściu gdzie indziej trzeba go skasować jawnym
  // `null` (nie negacją poprzedniego stanu). Bez tego zostawał w stanie:
  // „Więcej → Sezon → Pulpit” wracało na `/dashboard`, porównanie
  // `otwarteNaSciezce === sciezka` znów było prawdziwe i arkusz wyskakiwał
  // sam — z wpisem historii (`useModalBack`), fokusem na „×” (`useModalA11y`)
  // i tłem `z-[55]` przechwytującym dotyk kapsuły.
  //
  // To jedyne miejsce, gdzie stan gasimy w efekcie: `sciezka` pochodzi z
  // routera Nexta (system zewnętrzny), a bez tego menu „przypominałoby się”
  // po powrocie na trasę. Alternatywa (kluczowanie komponentu ścieżką)
  // przemontowywałaby przycisk „Więcej” przy każdej nawigacji i gubiła cel
  // przywracania fokusu z `useModalA11y`.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOtwarteNaSciezce((poprzednia) =>
      poprzednia === null || poprzednia === sciezka ? poprzednia : null,
    );
  }, [sciezka]);

  // Kapsuła dostaje przez ten ref `zamknijStan`, żeby wybór głównej zakładki
  // (Pulpit, Kadra, Plan, Dane) zawsze kończył się zamkniętym arkuszem.
  useEffect(() => {
    zamknijArkuszRef.current = zamknijStan;
    return () => {
      zamknijArkuszRef.current = null;
    };
  }, [zamknijArkuszRef, zamknijStan]);

  const zamknij = useModalBack({ otwarty: otwarte, onZamknij: zamknijStan });
  useModalA11y({
    panelRef,
    fokusStartowyRef: zamknijRef,
    onZamknij: zamknij,
    aktywny: otwarte && zamontowany,
  });

  // Podświetlenie z tego samego źródła co pozostałe zakładki: optymistyczny
  // wybór z `useNawigacja` gasi „Więcej” już przy tapnięciu innej zakładki.
  // Liczymy po widocznych pozycjach — na `/klub` przycisk świeci tylko
  // kierownikowi, który ma tę pozycję w arkuszu.
  const aktywnaWiecej = pozycje.some((pozycja) => aktywnaPozycja(pozycja.href));

  return (
    <>
      <li className="flex min-w-0">
        <button
          type="button"
          aria-label="Więcej"
          aria-haspopup="dialog"
          aria-expanded={otwarte}
          aria-controls={ID_ARKUSZA_WIECEJ}
          aria-current={aktywnaWiecej ? 'page' : undefined}
          data-zakladka-kapsuly=""
          onClick={przelacz}
          className={`flex h-full min-h-[48px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-[10px] font-semibold leading-none transition-colors transition-transform active:scale-[0.96] ${
            aktywnaWiecej ? 'nav-glass-active text-ok' : 'text-fg-muted hover:text-fg active:text-fg'
          }`}
        >
          {/* Ikona w `div`, nie w `span` — jedynym `span` w przycisku zostaje
              podpis, tak jak w pozostałych zakładkach kapsuły. Pigułkę
              `.nav-glass-active` nosi cały przycisk (ikona + podpis). */}
          <div
            aria-hidden="true"
            className="flex h-7 w-7 flex-shrink-0 items-center justify-center"
          >
            <MoreHorizontal
              className="h-[18px] w-[18px] flex-shrink-0"
              strokeWidth={aktywnaWiecej ? 2.4 : 2}
            />
          </div>
          <span className="whitespace-nowrap">Więcej</span>
        </button>
      </li>

      {zamontowany && otwarte
        ? createPortal(
            <>
              {/* Tło ma inną nazwę niż „×”, żeby czytnik nie czytał dwóch
                  przycisków „Zamknij menu” na jednym ekranie. Osobna warstwa
                  (`z-[55]`) — nad kapsułą (`z-40`), pod arkuszem (`z-[70]`). */}
              <button
                type="button"
                aria-label="Zamknij arkusz"
                data-testid="tlo-arkusza-wiecej"
                onClick={zamknij}
                className="pointer-events-auto fixed inset-0 z-[55] h-full w-full cursor-default bg-surface-0/80 backdrop-blur-md"
              />

              {/* Kontener nie łapie dotknięć (`pointer-events-none`) — nad
                  panelem nie ma żadnej przezroczystej nakładki, która
                  przechwytywałaby pierwsze tapnięcie w pozycję menu. */}
              <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-bottom)+4.75rem)] z-[70] flex justify-center px-3">
                <div
                  ref={panelRef}
                  id={ID_ARKUSZA_WIECEJ}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="mobile-more-tytul"
                  data-testid="arkusz-wiecej"
                  className="pointer-events-auto relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-line bg-surface-1 shadow-2xl shadow-shadow/80"
                >
                  <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <h2 id="mobile-more-tytul" className="text-base font-bold text-fg">
                        Więcej
                      </h2>
                      <p className="truncate text-xs text-fg-muted">
                        {pozycje.map((pozycja) => pozycja.label.toLowerCase()).join(', ')}
                      </p>
                    </div>
                    <button
                      ref={zamknijRef}
                      type="button"
                      onClick={zamknij}
                      aria-label="Zamknij menu"
                      className="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full bg-overlay-1 text-fg-soft transition-colors transition-transform hover:bg-overlay-2 hover:text-fg active:scale-[0.96]"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </header>

                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[calc(1rem_+_var(--safe-bottom))]">
                    <ul className="m-0 grid list-none gap-1.5 p-0">
                      {pozycje.map((pozycja) => {
                        const Icon = pozycja.icon;
                        const aktywna = aktywnaPozycja(pozycja.href);
                        return (
                          <li key={pozycja.href}>
                            <Link
                              href={pozycja.href}
                              prefetch={true}
                              onClick={() => {
                                // `pendingHref` ustawiamy dopiero na `click` —
                                // bez `preventDefault()`, więc Next nawiguje
                                // normalnie (arkusz zamyka się sam po zmianie
                                // ścieżki).
                                wybierz(pozycja.href);
                                // Ta sama trasa: `sciezka` się nie zmieni, więc
                                // arkusz musi zamknąć się ręcznie.
                                if (aktywna) zamknijStan();
                              }}
                              aria-current={aktywna ? 'page' : undefined}
                              className={`flex min-h-[56px] w-full touch-manipulation items-center gap-3 rounded-2xl border px-4 py-2 text-sm font-semibold transition-colors transition-transform active:scale-[0.98] ${
                                aktywna
                                  ? 'border-ok/40 bg-ok/10 text-ok'
                                  : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${
                                  aktywna ? 'bg-ok/15 ring-1 ring-ok/30' : 'bg-surface-2'
                                }`}
                              >
                                <Icon
                                  className="h-5 w-5 flex-shrink-0"
                                  strokeWidth={aktywna ? 2.4 : 2}
                                />
                              </span>
                              <span className="min-w-0 flex-1 truncate">{pozycja.label}</span>
                              <ChevronRight
                                className="h-4 w-4 flex-shrink-0 text-fg-muted"
                                aria-hidden="true"
                              />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
