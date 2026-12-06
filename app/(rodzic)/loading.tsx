/**
 * Fallback dla całej sekcji (rodzic) — trasy bez własnego `loading.tsx`
 * (/rodzic, /rodzic/kalendarz, /rodzic/dziecko/[id]) pokazują szkielet
 * od razu po pierwszym bajcie, zamiast pustego ekranu.
 *
 * Sekcja (app) miała taki plik od dawna; panel rodzica — mimo że jako jedyny
 * dociąga dane z RPC i licznik powiadomień — nie miał żadnego.
 */
export default function RodzicLoading() {
  return (
    <div className="relative w-full overflow-hidden">
      <header className="mb-6 flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-surface-2/70 animate-pulse" />
        <div>
          <div className="mb-2 h-5 w-40 rounded-lg bg-surface-2/70 animate-pulse" />
          <div className="h-3 w-28 rounded bg-surface-2/50 animate-pulse" />
        </div>
      </header>

      <div className="space-y-3">
        <div className="h-24 rounded-2xl border border-line bg-surface-1/70 animate-pulse" />
        <div className="h-24 rounded-2xl border border-line bg-surface-1/70 animate-pulse [animation-delay:80ms]" />
        <div className="h-24 rounded-2xl border border-line bg-surface-1/70 animate-pulse [animation-delay:160ms]" />
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </div>
  );
}
