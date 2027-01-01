'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

/**
 * „Kopiuj na WhatsApp” — jeden klik kopiuje gotową wiadomość do schowka,
 * żeby trener mógł wkleić ją w czacie drużyny bez pusha (np. gdy rodzic nie
 * ma włączonych powiadomień). Aplikacja nic nie wysyła sama — to celowo
 * tylko schowek, bez integracji z WhatsAppem.
 *
 * Etykieta zostaje bez zmian (pasek akcji nie „skacze”), na 2,5 s zmienia się
 * tylko ikona, a potwierdzenie leci toastem.
 */
export function KopiujWiadomosc({
  tekst,
  etykieta = 'Kopiuj na WhatsApp',
}: {
  /** Gotowa treść wiadomości (liczy `lib/komunikat-wydarzenia.ts`). */
  tekst: string;
  etykieta?: string;
}) {
  const [skopiowano, setSkopiowano] = useState(false);

  const kopiuj = async () => {
    try {
      await navigator.clipboard.writeText(tekst);
      setSkopiowano(true);
      toast.success('Skopiowano wiadomość');
      window.setTimeout(() => setSkopiowano(false), 2500);
    } catch {
      toast.error('Nie udało się skopiować — skopiuj treść ręcznie.');
    }
  };

  return (
    <button
      type="button"
      onClick={kopiuj}
      className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
    >
      {skopiowano ? (
        <Check className="h-3.5 w-3.5 flex-shrink-0 text-ok" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
      )}
      {etykieta}
    </button>
  );
}
