export default function KartaZawodnikaLoading() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-surface-0">
      {/* Bez pełnoekranowej warstwy `fixed inset-0` (przechwytywała pierwsze
          dotknięcie w treść przy wolnym łączu) — patrz `kadra/loading.tsx`. */}
      <div className="relative z-20 p-4 md:p-6 pb-28">
        <div className="max-w-4xl">
          <header className="mb-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface-2/70 animate-pulse" />
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2/70 animate-pulse" />
              <div>
                <div className="w-44 h-6 rounded-lg bg-surface-2/70 animate-pulse mb-1" />
                <div className="w-28 h-3 rounded bg-surface-2/50 animate-pulse" />
              </div>
            </div>
          </header>

          {/* Kafelki podsumowania */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 rounded-2xl bg-surface-2/60 animate-pulse"
                style={{ animationDelay: `${i * 90}ms` }}
              />
            ))}
          </div>

          {/* Historia treningów */}
          <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-5">
            <div className="w-40 h-4 rounded bg-surface-2/70 animate-pulse mb-4" />
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 py-2 border-b border-line-soft last:border-0"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <div className="w-9 h-9 rounded-xl bg-surface-2/70 animate-pulse" />
                  <div className="flex-1">
                    <div className="w-1/2 h-4 rounded bg-surface-2/70 animate-pulse mb-1" />
                    <div className="w-1/3 h-3 rounded bg-surface-2/50 animate-pulse" />
                  </div>
                  <div className="w-16 h-5 rounded-full bg-surface-2/60 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
