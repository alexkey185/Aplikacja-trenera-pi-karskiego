/**
 * Szkielet ekranu `/statystyki` — pasek okresów, cztery kafle KPI, wykres
 * trendu i ranking. Bez pełnoekranowej warstwy `fixed inset-0` (przechwytywała
 * pierwsze dotknięcie w treść przy wolnym łączu) — patrz `kadra/loading.tsx`.
 * Kształt odpowiada nowemu układowi: pasek filtrów + KPI + wykres + podium/ranking.
 */
export default function StatystykiLoading() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-surface-0">
      <div className="relative z-20 p-4 pb-28 md:p-6" role="status" aria-label="Ładowanie statystyk">
        <div className="max-w-screen-2xl" aria-hidden="true">
          <header className="mb-6 flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-2xl bg-surface-2/70" />
            <div>
              <div className="mb-1 h-6 w-32 animate-pulse rounded-lg bg-surface-2/70" />
              <div className="h-3 w-40 animate-pulse rounded bg-surface-2/50" />
            </div>
          </header>

          {/* Pasek okresów i filtrów */}
          <div className="mb-5 h-32 animate-pulse rounded-2xl border border-line bg-surface-1/80" />

          {/* Alert nieuzupełnionych list */}
          <div className="mb-4 h-20 animate-pulse rounded-2xl border border-line bg-surface-1/80" />

          {/* 4 kafelki KPI */}
          <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl bg-surface-2/60"
                style={{ animationDelay: `${i * 100}ms` }}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              {/* Wykres trendu */}
              <div className="h-64 animate-pulse rounded-3xl border border-line bg-surface-1/80" />
              {/* Ranking zawodników */}
              <div className="rounded-3xl border border-line bg-surface-1/80 p-5">
                <div className="mb-4 h-4 w-40 animate-pulse rounded bg-surface-2/70" />
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 py-2">
                      <div className="h-8 w-8 animate-pulse rounded-lg bg-surface-2/70" />
                      <div className="flex-1">
                        <div className="mb-1 h-4 w-2/3 animate-pulse rounded bg-surface-2/70" />
                        <div className="h-3 w-1/3 animate-pulse rounded bg-surface-2/50" />
                      </div>
                      <div className="h-4 w-12 animate-pulse rounded bg-surface-2/70" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-5 lg:col-span-1">
              {/* Podium TOP 3 */}
              <div className="h-56 animate-pulse rounded-3xl border border-line bg-surface-1/80" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}