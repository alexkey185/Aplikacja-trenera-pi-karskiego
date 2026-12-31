'use client';

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { BarChart3, X } from 'lucide-react';

import { formatDisplay } from '@/lib/dates';
import { useModalA11y } from '@/lib/modal-a11y';
import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';
import type { PozycjaPorownaniaKwartalow } from '@/lib/statystyki-obliczenia';

/**
 * Modal „Porównaj kwartały” — tabela I–IV wybranego roku: liczba zajęć,
 * średnia frekwencja (najlepszy kwartał wyróżniony), lider frekwencji
 * w kwartale oraz przycisk „Otwórz” przełączający widok na dany kwartał.
 *
 * Renderowany przez `createPortal` do `document.body` (nad dolną nawigacją),
 * z pułapką fokusu, Escape, obsługą „wstecz” Androida i `safe-area-inset-bottom`
 * — tak jak pozostałe modale w aplikacji.
 */
export function ModalPorownanieKwartalow({
  otwarty,
  onZamknij,
  rok,
  pozycje,
  linkKwartalu,
}: {
  otwarty: boolean;
  onZamknij: () => void;
  rok: number;
  pozycje: readonly PozycjaPorownaniaKwartalow[];
  linkKwartalu: (kwartal: PozycjaPorownaniaKwartalow['kwartal']) => string;
}) {
  const zamontowany = useMounted();
  const panelRef = useRef<HTMLDivElement>(null);
  const zamknijRef = useRef<HTMLButtonElement>(null);

  const zamknij = useModalBack({ otwarty, onZamknij });
  useModalA11y({
    panelRef,
    fokusStartowyRef: zamknijRef,
    onZamknij: zamknij,
    aktywny: otwarty,
  });

  if (!zamontowany || !otwarty) return null;

  const najlepszy = pozycje.find((p) => p.najlepszy) ?? null;
  const biezacyAdres = `${window.location.pathname}${window.location.search}`;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Zamknij porównanie kwartałów"
        onClick={zamknij}
        className="absolute inset-0 h-full w-full cursor-default bg-surface-0/80 backdrop-blur-md"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="porownanie-kwartalow-tytul"
        className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-1 shadow-2xl shadow-shadow/80 sm:rounded-3xl"
      >
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-info/15 text-info">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="porownanie-kwartalow-tytul" className="text-base font-bold text-fg">
              Porównanie kwartałów {rok}
            </h2>
            <p className="truncate text-xs text-fg-muted">
              Liczba zajęć, średnia frekwencja i lider kwartału
            </p>
          </div>
          <button
            ref={zamknijRef}
            type="button"
            onClick={zamknij}
            aria-label="Zamknij porównanie kwartałów"
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[calc(1rem_+_var(--safe-bottom))] sm:p-4 sm:pb-4">
          <ul className="space-y-2" data-testid="porownanie-kwartaly">
            {pozycje.map((pozycja) => (
              <li
                key={pozycja.kwartal}
                className={`rounded-2xl border p-3 ${
                  pozycja.najlepszy ? 'border-ok/50 bg-ok/10' : 'border-line bg-surface-2/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-fg">
                        {pozycja.rzymski} kwartał
                      </span>
                      {pozycja.najlepszy && (
                        <span className="rounded-md border border-ok/50 bg-ok/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ok">
                          Najlepszy
                        </span>
                      )}
                      {pozycja.trwa && (
                        <span className="text-[10px] font-semibold text-fg-muted">
                          trwa · {formatDisplay(pozycja.od)}–{formatDisplay(pozycja.do)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
                      <span>
                        Zajęcia:{' '}
                        <strong className="tabular-nums text-fg">{pozycja.liczbaZajec}</strong>
                      </span>
                      <span>
                        Średnia frekwencja:{' '}
                        <strong className="tabular-nums text-fg">
                          {pozycja.procent === null ? '—' : `${pozycja.procent}%`}
                        </strong>
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-fg-muted">
                      Lider:{' '}
                      {pozycja.lider ? (
                        <span className="font-semibold text-fg">
                          {pozycja.lider.imie} {pozycja.lider.nazwisko} ·{' '}
                          {pozycja.lider.procent}%
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </div>
                  </div>
                  <Link
                    href={linkKwartalu(pozycja.kwartal)}
                    // Tylko link do już otwartego kwartału nie zmieni adresu —
                    // wtedy domykamy modal sami (`zamknij` cofa nasz wpis
                    // historii). Po prawdziwej nawigacji modal zamyka zmiana
                    // adresu, a `history.back()` cofnąłby świeży skok.
                    onClick={
                      linkKwartalu(pozycja.kwartal) === biezacyAdres ? zamknij : undefined
                    }
                    aria-label={`Otwórz ${pozycja.rzymski} kwartał ${rok}`}
                    className="inline-flex min-h-11 flex-shrink-0 items-center rounded-xl border border-line bg-overlay-1 px-3 text-xs font-bold text-fg transition-colors hover:bg-overlay-2"
                  >
                    Otwórz
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {najlepszy && (
            <p className="mt-3 text-xs text-fg-muted">
              Najlepszy kwartał:{' '}
              <strong className="text-ok">{najlepszy.rzymski} kwartał</strong>
              {najlepszy.procent !== null
                ? ` — ${najlepszy.procent}% średniej frekwencji`
                : ''}
              .
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
