import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-surface-0">
      <div className="fixed inset-0 z-10 bg-surface-0/70 md:backdrop-blur-sm" />

      <div className="relative z-20 min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 shadow-2xl shadow-black/60 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-fg-faint via-fg-faint to-surface-3 shadow-2xl shadow-slate-500/30 mb-4">
            <Search className="w-7 h-7 text-fg" strokeWidth={2.5} />
          </div>

          <div className="text-4xl font-black text-fg-faint mb-2">404</div>
          <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
            Nie znaleziono strony
          </h1>
          <p className="text-sm text-fg-muted leading-relaxed mb-6">
            Ta strona nie istnieje albo została przeniesiona.
          </p>

          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50"
          >
            <ArrowLeft className="w-4 h-4" />
            Wróć do pulpitu
          </Link>
        </div>
      </div>
    </main>
  );
}