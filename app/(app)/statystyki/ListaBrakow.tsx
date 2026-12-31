'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

import { formatDisplay } from '@/lib/dates';
import { linkObecnosci } from '@/lib/obecnosc-powrot';
import type { BrakListy } from '@/lib/statystyki-obliczenia';

const ETYKIETY_TYPU: Record<string, string> = {
  trening: 'Trening',
  trening_motoryczny: 'Motoryczny',
  mecz: 'Mecz',
  sparing: 'Sparing',
  turniej: 'Turniej',
};

/** Krótka gotowa wiadomość do wklejenia w mail/SMS — aplikacja sama nic nie wysyła. */
export function tekstPrzypomnienia(brak: BrakListy, origin: string): string {
  const kiedy = `${formatDisplay(brak.data)}${brak.godzina ? `, ${brak.godzina.slice(0, 5)}` : ''}`;
  const kto = brak.druzynaNazwa ? `${brak.druzynaNazwa} — ` : '';
  const link = `${origin}${linkObecnosci(brak.id, 'statystyki')}`;
  return `Przypomnienie: uzupełnij listę obecności — ${kto}${kiedy}. Link: ${link}`;
}

/**
 * Zbiorcza lista „Nieuzupełnione listy w klubie” (widok kierownika): każda
 * pozycja niesie drużynę i trenera, bezpośredni link do uzupełnienia obecności
 * oraz przycisk „Kopiuj przypomnienie” (schowek) — aplikacja nie wysyła sama
 * maili ani SMS-ów. Brak wpisu nie jest nieobecnością, więc te zajęcia nie
 * zaniżają frekwencji.
 */
export function ListaBrakow({ braki }: { braki: readonly BrakListy[] }) {
  const [skopiowane, setSkopiowane] = useState<number | null>(null);

  if (braki.length === 0) return null;

  const kopiuj = async (brak: BrakListy) => {
    const tekst = tekstPrzypomnienia(brak, window.location.origin);
    try {
      await navigator.clipboard.writeText(tekst);
      setSkopiowane(brak.id);
      toast.success('Skopiowano przypomnienie do schowka');
    } catch {
      toast.error('Nie udało się skopiować — skopiuj treść ręcznie.');
    }
  };

  return (
    <section
      className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 shadow-lg shadow-amber-500/10 md:p-5"
      data-testid="statystyki-braki"
    >
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20">
          <AlertTriangle className="h-5 w-5 text-warn" strokeWidth={2.5} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-warn-soft md:text-base">
            Nieuzupełnione listy w klubie ({braki.length})
          </h3>
          <p className="mt-0.5 text-xs text-warn-soft/80">
            Brak wpisu nie jest nieobecnością — frekwencja liczy tylko uzupełnione listy.
          </p>
        </div>
      </div>

      <ul className="space-y-1.5">
        {braki.map((brak) => (
          <li
            key={brak.id}
            className="flex flex-col gap-2 rounded-xl border border-amber-400/30 bg-surface-1/60 p-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-fg">
                {brak.druzynaNazwa || 'Drużyna'} · {formatDisplay(brak.data)}
                {brak.godzina ? `, ${brak.godzina.slice(0, 5)}` : ''}
              </div>
              <div className="text-[11px] text-fg-muted">
                {ETYKIETY_TYPU[brak.typ] ?? brak.typ}
                {brak.trener ? ` · trener: ${brak.trener}` : ''}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={linkObecnosci(brak.id, 'statystyki')}
                aria-label={`Uzupełnij listę obecności: ${brak.druzynaNazwa}, ${formatDisplay(brak.data)}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-warn-soft transition-all hover:bg-amber-500/25"
              >
                Uzupełnij →
              </Link>
              <button
                type="button"
                onClick={() => kopiuj(brak)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2"
              >
                {skopiowane === brak.id ? (
                  <Check className="h-3.5 w-3.5 text-ok" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                Kopiuj przypomnienie
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
