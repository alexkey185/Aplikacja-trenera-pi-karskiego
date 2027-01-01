'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

/**
 * Schowek z bezpiecznym fallbackiem.
 *
 * `navigator.clipboard` istnieje tylko w bezpiecznym kontekście (https /
 * localhost) i bywa zablokowany w starszych przeglądarkach oraz w widoku
 * „prywatnym”. Wtedy próbujemy starej drogi: ukryta `textarea` +
 * `document.execCommand('copy')`. Dopiero gdy obie zawiodą, `false` wraca do
 * komponentu i leci toast z instrukcją ręcznego skopiowania — użytkownik nigdy
 * nie zostaje z przyciskiem, który „nic nie robi”.
 */
async function skopiujTekst(tekst: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(tekst);
      return true;
    }
  } catch {
    // Brak zgody / brak kontekstu bezpiecznego — lecimy fallbackiem.
  }

  try {
    const pole = document.createElement('textarea');
    pole.value = tekst;
    pole.setAttribute('readonly', '');
    pole.setAttribute('aria-hidden', 'true');
    pole.style.position = 'fixed';
    pole.style.top = '0';
    pole.style.left = '0';
    pole.style.opacity = '0';
    document.body.appendChild(pole);
    pole.select();
    pole.setSelectionRange(0, tekst.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(pole);
    return ok;
  } catch {
    return false;
  }
}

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
    const udaloSie = await skopiujTekst(tekst);
    if (udaloSie) {
      setSkopiowano(true);
      toast.success('Skopiowano wiadomość');
      window.setTimeout(() => setSkopiowano(false), 2500);
      return;
    }
    toast.error('Nie udało się skopiować — skopiuj treść ręcznie.');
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
