/**
 * Fallback dla CAŁEJ sekcji (app) — trasy bez własnego `loading.tsx`
 * (np. /sezon, /druzyny, /formularze) pokazują szkielet natychmiast po
 * pierwszym bajcie, zamiast pustego, ciemnego ekranu. Trasy z własnym
 * `loading.tsx` nadal używają swoich wersji.
 *
 * Telefon dostaje teraz ten sam wariant szkieletu co desktop, tylko w jednej
 * kolumnie, dopasowany do małego ekranu. Wcześniej stał tu wordmark `talent.`
 * na pełnym ekranie — przy zwykłym kliknięciu w menu wyglądało to jak restart
 * aplikacji, a nie jak ładowanie kolejnej listy. Wordmark ma sens tylko tam,
 * gdzie naprawdę startuje aplikacja (`/start`).
 */
export default function AppLoading() {
  return (
    <>
      <div className="w-full md:hidden" aria-hidden="true">
        <div className="mb-6">
          <div className="h-6 w-40 animate-pulse rounded-lg bg-surface-2/70" />
          <div className="mt-2 h-3 w-28 animate-pulse rounded bg-surface-2/50" />
        </div>

        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-line bg-surface-1/70"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="flex items-center gap-3 p-4">
                <div className="h-10 w-10 flex-shrink-0 rounded-xl bg-surface-2/70" />
                <div className="min-w-0 flex-1">
                  <div className="h-4 w-32 rounded bg-surface-2/60" />
                  <div className="mt-2 h-3 w-24 rounded bg-surface-2/40" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative hidden w-full max-w-2xl overflow-hidden md:block">
        <header className="mb-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 animate-pulse rounded-2xl bg-surface-2/70" />
              <div>
                <div className="mb-2 h-6 w-32 animate-pulse rounded-lg bg-surface-2/70" />
                <div className="h-3 w-24 animate-pulse rounded bg-surface-2/50" />
              </div>
            </div>
            <div className="h-10 w-10 animate-pulse rounded-full bg-surface-2/70" />
          </div>
        </header>

        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface-1/70" />
          <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface-1/70 [animation-delay:80ms]" />
          <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface-1/70 [animation-delay:160ms]" />
        </div>
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </>
  );
}
