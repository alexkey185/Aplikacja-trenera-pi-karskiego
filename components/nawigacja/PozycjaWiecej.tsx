'use client';

import { useRef, useState } from 'react';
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
 * Arkusz jest w portalu do `document.body` z `z-[70]`: nad kapsułą (`z-40`)
 * i kartą instalacji PWA (`z-[60]`), pod modalami (`z-[100]`). Tło przyciemnia
 * stronę od `z-30`, ale kapsuła i FAB-y zostają nad nim — tapnięcie FAB-a
 * z otwartym arkuszem ma nadal działać, a arkusz zamyka się sam po zmianie
 * ścieżki (tak jak menu drużyn w `TopBar`).
 */
export const ID_ARKUSZA_WIECEJ = 'mobile-more-sheet';

export function PozycjaWiecej({
  aktywnaPozycja,
  wybierz,
  pokazKlub,
}: WlasciwosciNawigacjiMobilnej) {
  const sciezka = usePathname();
  const zamontowany = useMounted();
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);
  // Klub tylko dla kierownika — ta sama flaga, którą sidebar filtruje
  // `NAV_GROUPS` (`BottomNav`), więc oba miejsca nie mogą się rozjechać.
  const pozycje = pozycjeArkuszaWiecej(pokazKlub);

  // Arkusz jest otwarty tylko na ścieżce, na której go otwarto. Po nawigacji
  // `sciezka` się zmienia, więc arkusz znika sam — bez `setState` w `onClick`
  // linku. Dzięki temu `useModalBack` (cleanup `usun()`) widzi inną ścieżkę
  // i nie woła `history.back()`, które cofałoby przejście do wybranej sekcji.
  const [otwarteNaSciezce, setOtwarteNaSciezce] = useState<string | null>(null);
  const otwarte = otwarteNaSciezce === sciezka;
  const zamknijStan = () => setOtwarteNaSciezce(null);
  const przelacz = () =>
    setOtwarteNaSciezce((poprzednia) => (poprzednia === sciezka ? null : sciezka));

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
            <div className="fixed inset-0 z-[70] flex items-end justify-center">
              {/* Tło ma inną nazwę niż „×”, żeby czytnik nie czytał dwóch
                  przycisków „Zamknij menu” na jednym ekranie. */}
              <button
                type="button"
                aria-label="Zamknij arkusz"
                onClick={zamknij}
                className="absolute inset-0 h-full w-full cursor-default bg-surface-0/80 backdrop-blur-md"
              />

              <div
                ref={panelRef}
                id={ID_ARKUSZA_WIECEJ}
                role="dialog"
                aria-modal="true"
                aria-labelledby="mobile-more-tytul"
                data-testid="arkusz-wiecej"
                className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-shadow/80"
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
                    className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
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
                            onPointerDown={() => wybierz(pozycja.href)}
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
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
