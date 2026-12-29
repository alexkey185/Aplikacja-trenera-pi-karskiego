export default function DruzynyLoading() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-surface-0">
      {/* Bez pełnoekranowej warstwy `fixed inset-0`: przy wolnym łączu
          przechwytywała pierwsze dotknięcie w treść (trener tapiał drugi raz).
          Szkielet w miejscu treści wystarcza — patrz `kadra/loading.tsx`. */}
      <div className="relative z-20 p-4 md:p-6 pb-28">
        <div className="max-w-4xl">
          <header className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2/70 animate-pulse" />
              <div>
                <div className="w-40 h-6 rounded-lg bg-surface-2/70 animate-pulse mb-1" />
                <div className="w-52 h-3 rounded bg-surface-2/50 animate-pulse" />
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-surface-2/70 animate-pulse" />
          </header>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-4 bg-overlay-1 border border-line rounded-2xl p-4"
                style={{ animationDelay: `${i * 90}ms` }}
              >
                <div className="w-12 h-12 rounded-2xl bg-surface-2/70 animate-pulse shrink-0" />
                <div className="flex-1">
                  <div className="w-2/3 h-4 rounded bg-surface-2/70 animate-pulse mb-2" />
                  <div className="w-1/2 h-3 rounded bg-surface-2/50 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
