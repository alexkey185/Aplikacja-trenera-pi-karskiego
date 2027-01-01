'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Share2 } from 'lucide-react';
import { toast } from 'sonner';

import { linkWhatsAppUdostepnij } from '@/lib/whatsapp';

/**
 * „Udostępnij na WhatsApp” — publikacja planu tygodnia na grupie rodziców.
 *
 * Ścieżki, w kolejności:
 *  1. Telefon z Web Share API (`navigator.share`) — systemowe okno z gotową
 *     treścią (wielolinijkowy plan z kropkami kolorów typów zajęć, uwagami
 *     i linkiem do panelu rodzica). Trener wybiera WhatsApp i wysyła.
 *     Anulowanie okna (`AbortError`) kończy się cicho — to nie błąd.
 *  2. Brak Web Share (desktop, starsze WebView) albo błąd — treść ląduje
 *     w schowku z potwierdzeniem, a obok stoi zwykły link `wa.me`, który
 *     otwiera WhatsAppa z tą samą wiadomością.
 *
 * Świadomie BEZ wysyłania pliku przez `navigator.share({ files })`: przeglądarka
 * nie umie wygenerować PDF-a bez zewnętrznej biblioteki, a `wa.me` nie przenosi
 * załączników. Plik (PDF) trener zapisuje przyciskiem „Drukuj / Zapisz PDF”
 * i dołącza go w WhatsAppie sam — treść wiadomości jest wtedy już gotowa.
 *
 * Etykieta przycisku się nie zmienia (pasek akcji nie „skacze”) — po
 * skopiowaniu zmienia się tylko ikona na ~2,5 s.
 */
export function UdostepnijPlanWhatsApp({ tytul, tekst }: { tytul: string; tekst: string }) {
  const [skopiowano, setSkopiowano] = useState(false);
  const timer = useRef<number | null>(null);
  const link = linkWhatsAppUdostepnij(tekst);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const oznaczSkopiowanie = () => {
    setSkopiowano(true);
    toast.success('Skopiowano plan — wklej go na WhatsAppie');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSkopiowano(false), 2500);
  };

  const udostepnij = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: tytul, text: tekst });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        // Brak zgody albo brak celu udostępniania → schowek.
      }
    }

    try {
      await navigator.clipboard.writeText(tekst);
      oznaczSkopiowanie();
    } catch {
      toast.error('Nie udało się skopiować — użyj linku „Otwórz WhatsApp”.');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void udostepnij()}
        className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-ok/50 bg-ok/10 px-4 text-sm font-bold text-ok transition-colors hover:bg-ok/20"
      >
        {skopiowano ? (
          <Check className="h-4 w-4 shrink-0 text-ok" aria-hidden />
        ) : (
          <Share2 className="h-4 w-4 shrink-0" aria-hidden />
        )}
        Udostępnij na WhatsApp
      </button>

      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
          Otwórz WhatsApp
        </a>
      )}
    </div>
  );
}
