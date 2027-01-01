'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { toast } from 'sonner';

/**
 * „Udostępnij podsumowanie” na ekranie wydruku raportu.
 *
 * Telefon: systemowe okno udostępniania (`navigator.share`) — jedna treść,
 * zero plików. Anulowanie okna (`AbortError`) kończy się cicho, bo to nie błąd.
 * Desktop i starsze WebView (brak `navigator.share`) oraz każdy inny błąd
 * spadają na schowek (`navigator.clipboard.writeText`) z krótkim
 * potwierdzeniem w toastcie. Komponent nie zna treści raportu — dostaje gotowy
 * tekst z `lib/raport-udostepnij`.
 *
 * Etykieta przycisku nie zmienia się po skopiowaniu (żeby pasek akcji nie
 * „skakał”), zmienia się tylko ikona na ~2,5 s.
 */
export function UdostepnijPodsumowanie({
  tytul,
  tekst,
}: {
  /** Tytuł dla systemowego okna udostępniania (nazwa raportu). */
  tytul: string;
  /** Gotowe podsumowanie tekstowe (wielolinijkowe). */
  tekst: string;
}) {
  const [skopiowano, setSkopiowano] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const oznaczSkopiowanie = () => {
    setSkopiowano(true);
    toast.success('Skopiowano podsumowanie');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSkopiowano(false), 2500);
  };

  const udostepnij = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: tytul, text: tekst });
        return;
      } catch (err) {
        // Użytkownik zamknął systemowe okno — cisza, bez komunikatu błędu.
        if (err instanceof Error && err.name === 'AbortError') return;
        // Każdy inny błąd (np. brak zgody, brak celu udostępniania) → schowek.
      }
    }

    try {
      await navigator.clipboard.writeText(tekst);
      oznaczSkopiowanie();
    } catch {
      toast.error('Nie udało się skopiować — skopiuj treść ręcznie.');
    }
  };

  return (
    <button
      type="button"
      onClick={udostepnij}
      className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg transition-colors hover:bg-overlay-2 sm:px-4"
    >
      {skopiowano ? (
        <Check className="h-4 w-4 shrink-0 text-ok" aria-hidden />
      ) : (
        <Share2 className="h-4 w-4 shrink-0" aria-hidden />
      )}
      Udostępnij podsumowanie
    </button>
  );
}
