'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Bell, Check, Copy } from 'lucide-react';

import { adresInstalacji, trescWiadomosciDlaRodzica } from '@/lib/instalacja';

/**
 * Kafel „ilu rodziców ma powiadomienia” na kadrze.
 *
 * Liczby wylicza serwer (`getPokryciePush`), bo potrzebuje `service_role` —
 * polityki `push_subscriptions` pokazują trenerowi tylko jego własne wiersze.
 * Tutaj zostaje sam interfejs: pasek postępu, przycisk ze schowkiem i link do
 * instrukcji. Dzięki temu `lib/powiadomienia-pokrycie.ts` (server-only) nie
 * trafia do paczki klienta.
 */
export function PokryciePush({
  etykieta,
  procent,
  opiekunowie,
  pokazDopraszanie,
}: {
  etykieta: string;
  procent: number;
  opiekunowie: number;
  pokazDopraszanie: boolean;
}) {
  const [skopiowano, setSkopiowano] = useState(false);

  const kopiujWiadomosc = async () => {
    const tresc = trescWiadomosciDlaRodzica({
      linkInstalacji: adresInstalacji(window.location.origin),
    });
    try {
      await navigator.clipboard.writeText(tresc);
      setSkopiowano(true);
    } catch {
      // Bez Clipboard API (http, stara przeglądarka) zostaje link do instrukcji.
      setSkopiowano(false);
    }
  };

  return (
    <section className="mb-3 rounded-2xl border border-line bg-surface-1/80 p-4 shadow-lg shadow-black/20 md:mb-6 md:rounded-3xl md:p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-green-400/20 bg-green-500/10">
          <Bell className="h-5 w-5 text-ok" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Powiadomienia push
          </h2>
          <p className="text-sm font-semibold text-fg">{etykieta}</p>
        </div>
        {opiekunowie > 0 && (
          <span className="shrink-0 text-xs font-bold text-fg-muted">{procent}%</span>
        )}
      </div>

      {opiekunowie > 0 && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-overlay-2">
          <div
            className="h-full rounded-full bg-gradient-to-r from-green-500 to-green-400"
            style={{ width: `${procent}%` }}
          />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {pokazDopraszanie ? (
          <button
            type="button"
            onClick={kopiujWiadomosc}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              skopiowano
                ? 'border-green-400/50 bg-green-500/15 text-ok-soft'
                : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
            }`}
          >
            {skopiowano ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {skopiowano ? 'Wiadomość w schowku' : 'Kopiuj wiadomość dla reszty'}
          </button>
        ) : (
          <span className="text-xs text-fg-muted">
            {opiekunowie === 0
              ? 'Zaproś rodziców z karty zawodnika — bez konta nie ma komu wysyłać powiadomień.'
              : 'Komplet — nie ma kogo dopraszać.'}
          </span>
        )}
        <Link
          href="/instalacja"
          className="text-xs font-semibold text-ok-strong hover:underline"
        >
          Instrukcja instalacji
        </Link>
      </div>
    </section>
  );
}
