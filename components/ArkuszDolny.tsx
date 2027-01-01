'use client';

import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';

/**
 * Arkusz dolny (bottom-sheet) — wspólny szkielet okien ogłoszeń.
 *
 * Ten sam wzorzec co `components/ModalDnia.tsx`: `createPortal` do
 * `document.body` (inaczej `z-[60]` jest przycinane do kontekstu `z-10`
 * `<main>` i dolna nawigacja wychodzi nad okno), `useModalBack` (systemowy
 * „wstecz” zamyka arkusz) i `useModalA11y` (Escape, pułapka fokusu, blokada
 * przewijania tła, powrót fokusu).
 *
 * Na telefonie arkusz wychodzi z dołu (`items-end`, zaokrąglone tylko górne
 * rogi, `max-h-[88dvh]`), a od `sm` staje się wyśrodkowanym oknem. Poniżej
 * `sm` panel zajmuje pełną szerokość — bez marginesu, który na 360 px zjadałby
 * 24 px treści.
 *
 * Komponent jest montowany tylko wtedy, gdy arkusz jest otwarty
 * (`{otwarty && <ArkuszDolny …/>}`) — hooki historii i foksu nie żyją więc
 * w ukrytym DOM.
 */
export function ArkuszDolny({
  tytul,
  opis,
  onZamknij,
  children,
  stopka,
  etykietaZamkniecia = 'Zamknij okno',
}: {
  tytul: string;
  /** Jedno zdanie pod tytułem (może zostać pominięte). */
  opis?: string;
  onZamknij: () => void;
  children: ReactNode;
  /** Przyklejony dół arkusza (np. przycisk głównej akcji). */
  stopka?: ReactNode;
  etykietaZamkniecia?: string;
}) {
  const zamontowany = useMounted();
  if (!zamontowany) return null;
  return (
    <TrescArkusza
      tytul={tytul}
      opis={opis}
      onZamknij={onZamknij}
      stopka={stopka}
      etykietaZamkniecia={etykietaZamkniecia}
    >
      {children}
    </TrescArkusza>
  );
}

function TrescArkusza({
  tytul,
  opis,
  onZamknij,
  children,
  stopka,
  etykietaZamkniecia,
}: {
  tytul: string;
  opis?: string;
  onZamknij: () => void;
  children: ReactNode;
  stopka?: ReactNode;
  etykietaZamkniecia: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);

  const zamknij = useModalBack({ otwarty: true, onZamknij });
  useModalA11y({ panelRef, fokusStartowyRef: zamknijRef, onZamknij: zamknij });

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-surface-0/80 backdrop-blur-md"
        onClick={zamknij}
        aria-hidden
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="arkusz-dolny-tytul"
        aria-describedby={opis ? 'arkusz-dolny-opis' : undefined}
        className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-black/60 animate-fadeIn sm:max-w-xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 pb-3 pt-4 sm:px-6">
          <div className="min-w-0">
            <h2 id="arkusz-dolny-tytul" className="truncate text-base font-bold text-fg sm:text-lg">
              {tytul}
            </h2>
            {opis ? (
              <p id="arkusz-dolny-opis" className="mt-0.5 text-xs text-fg-muted sm:text-sm">
                {opis}
              </p>
            ) : null}
          </div>
          <button
            ref={zamknijRef}
            type="button"
            onClick={zamknij}
            aria-label={etykietaZamkniecia}
            className="-mr-1 flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full bg-surface-2 text-fg transition-colors hover:bg-surface-3"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 ${
            stopka ? '' : 'pb-[calc(1rem_+_var(--safe-bottom))]'
          }`}
        >
          {children}
        </div>

        {stopka ? (
          <div className="border-t border-line bg-surface-1 px-4 pt-3 pb-[calc(0.75rem_+_var(--safe-bottom))] sm:px-6 sm:pb-3">
            {stopka}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
