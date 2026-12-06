'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCw, Home } from 'lucide-react';

/**
 * Granica błędu dla całej sekcji rodzica (/rodzic/*).
 *
 * Wcześniej `error.tsx` miała tylko sekcja (app) — awaria w panelu rodzica
 * (np. chwilowy błąd Supabase przy liczeniu nowych decyzji) kończyła się
 * domyślnym ekranem Next.js bez żadnej drogi powrotu. Tu rodzic dostaje
 * przycisk „spróbuj ponownie" i link do swojego panelu.
 */
export default function RodzicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Rodzic section error:', error);
  }, [error]);

  return (
    <div className="w-full max-w-2xl">
      <div className="rounded-3xl border border-red-400/30 bg-surface-1/80 p-8 text-center shadow-2xl shadow-black/60 backdrop-blur-md">
        <div className="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-red-400 via-red-500 to-red-700 shadow-2xl shadow-red-500/30">
          <AlertTriangle className="h-8 w-8 text-fg" strokeWidth={2.5} />
        </div>

        <h1 className="mb-2 text-2xl font-bold text-fg drop-shadow-lg">
          Nie udało się wczytać panelu
        </h1>
        <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-fg-muted">
          Coś przerwało wczytywanie tej sekcji. Spróbuj ponownie — jeśli błąd
          wraca, odśwież stronę za chwilę.
        </p>

        {error.digest && (
          <p className="mb-6 break-all font-mono text-[10px] text-fg-faint">
            Kod błędu: {error.digest}
          </p>
        )}

        <div className="mx-auto flex max-w-md flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-green-500 to-green-600 py-3.5 font-bold text-fg transition-all hover:from-green-400 hover:to-green-500 hover:shadow-xl hover:shadow-green-500/50"
          >
            <RotateCw className="h-4 w-4" />
            Spróbuj ponownie
          </button>
          <Link
            href="/rodzic"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-overlay-1 py-3.5 text-sm font-semibold text-fg-soft transition-all hover:border-line-strong hover:bg-overlay-2 hover:text-fg"
          >
            <Home className="h-4 w-4" />
            Panel rodzica
          </Link>
        </div>
      </div>
    </div>
  );
}
