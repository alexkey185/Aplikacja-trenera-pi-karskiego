/**
 * Fallback dla CAŁEJ sekcji (app) — trasy bez własnego `loading.tsx`
 * (np. /sezon, /druzyny, /ustawienia, /zawodnicy) pokazują szkielet
 * natychmiast po pierwszym bajcie, zamiast pustego, ciemnego ekranu.
 * Trasy z własnym loading.tsx nadal używają swoich wersji.
 */
export default function AppLoading() {
  return (
    <div className="relative w-full max-w-2xl overflow-hidden">
      <header className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/70 animate-pulse" />
            <div>
              <div className="w-32 h-6 rounded-lg bg-slate-800/70 animate-pulse mb-2" />
              <div className="w-24 h-3 rounded bg-slate-800/50 animate-pulse" />
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-slate-800/70 animate-pulse" />
        </div>
      </header>

      <div className="space-y-3">
        <div className="h-24 rounded-2xl bg-slate-900/70 border border-white/10 animate-pulse" />
        <div className="h-24 rounded-2xl bg-slate-900/70 border border-white/10 animate-pulse [animation-delay:80ms]" />
        <div className="h-24 rounded-2xl bg-slate-900/70 border border-white/10 animate-pulse [animation-delay:160ms]" />
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </div>
  );
}
