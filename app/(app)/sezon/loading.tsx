export default function SezonLoading() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-surface-0">
      {/* Bez pełnoekranowej warstwy `fixed inset-0` (przechwytywała pierwsze
          dotknięcie w treść przy wolnym łączu) — patrz `kadra/loading.tsx`. */}
      <div className="relative z-20 p-4 md:p-6 pb-28">
        <div className="max-w-4xl">
          <header className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2/70 animate-pulse" />
              <div>
                <div className="w-36 h-6 rounded-lg bg-surface-2/70 animate-pulse mb-1" />
                <div className="w-48 h-3 rounded bg-surface-2/50 animate-pulse" />
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-surface-2/70 animate-pulse" />
          </header>

          {/* Bilans sezonu */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-20 rounded-2xl bg-surface-2/60 animate-pulse"
                style={{ animationDelay: `${i * 90}ms` }}
              />
            ))}
          </div>

          {/* Lista meczów */}
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="bg-surface-1/80 backdrop-blur-md border border-line rounded-2xl p-4 flex items-center gap-4"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="w-11 h-11 rounded-xl bg-surface-2/70 animate-pulse shrink-0" />
                <div className="flex-1">
                  <div className="w-1/2 h-4 rounded bg-surface-2/70 animate-pulse mb-2" />
                  <div className="w-1/3 h-3 rounded bg-surface-2/50 animate-pulse" />
                </div>
                <div className="w-14 h-7 rounded-lg bg-surface-2/60 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
