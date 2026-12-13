'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCw, Home } from 'lucide-react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App section error:', error);
  }, [error]);

  return (
    <div className="max-w-2xl py-12">
      <div className="bg-surface-1/80 backdrop-blur-md border border-red-400/30 rounded-3xl p-8 shadow-2xl shadow-black/60 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-red-400 via-red-500 to-red-700 shadow-2xl shadow-red-500/30 mb-5">
          <AlertTriangle className="w-8 h-8 text-fg" strokeWidth={2.5} />
        </div>

        <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
          Coś poszło nie tak
        </h1>
        <p className="text-sm text-fg-muted leading-relaxed mb-6 max-w-md mx-auto">
          Nie udało się załadować tej sekcji. Możesz spróbować ponownie albo wrócić
          do pulpitu.
        </p>

        {error.digest && (
          <p className="text-[10px] text-fg-faint font-mono mb-6 break-all">
            Kod błędu: {error.digest}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={reset}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-br from-ok-solid to-ok-solid-hover hover:from-ok-solid-hover hover:to-ok-solid-hover text-on-ok font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50"
          >
            <RotateCw className="w-4 h-4" />
            Spróbuj ponownie
          </button>
          <Link
            href="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3.5 rounded-2xl text-sm transition-all"
          >
            <Home className="w-4 h-4" />
            Pulpit
          </Link>
        </div>
      </div>
    </div>
  );
}