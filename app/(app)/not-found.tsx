import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';

export default function AppNotFound() {
  return (
    <div className="max-w-2xl py-12">
      <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-8 shadow-2xl shadow-black/60 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-fg-faint via-fg-faint to-surface-3 shadow-2xl shadow-slate-500/30 mb-5">
          <Search className="w-8 h-8 text-fg" strokeWidth={2.5} />
        </div>

        <div className="text-5xl font-black text-fg-faint mb-2">404</div>
        <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
          Nie znaleziono strony
        </h1>
        <p className="text-sm text-fg-muted leading-relaxed mb-6 max-w-md mx-auto">
          Ta strona nie istnieje albo została przeniesiona.
        </p>

        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center gap-2 bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 px-6 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50"
        >
          <ArrowLeft className="w-4 h-4" />
          Wróć do pulpitu
        </Link>
      </div>
    </div>
  );
}