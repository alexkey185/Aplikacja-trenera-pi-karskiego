/**
 * Szkielet Kadry — pierwszy ekran, na który trener tapnie po otwarciu PWA.
 *
 * Ten plik jest odpowiedzią na zgłoszenie „wchodzę z Pulpitu w Kadrę i przez
 * chwilę nic się nie dzieje, muszę klikać kilka razy”. Obok optymistycznego
 * podświetlenia w `BottomNav` to druga połowa poprawki: Next pokazuje ten
 * szkielet NATYCHMIAST po tapnięciu (zanim serwer odda dane), więc dotyk ma
 * widoczną reakcję nawet na wolnym łączu.
 *
 * Wcześniejsza wersja miała pełnoekranową warstwę `fixed inset-0` na cały
 * viewport — na iOS wymuszała osobną warstwę kompozycji i przygaszała treść,
 * a `overflow-hidden` ucinał szkielet, gdy karty nie mieściły się na wysokości
 * ekranu (na telefonie poziomo leżało 6 kart w jednej kolumnie). Teraz to
 * zwykły blok w miejscu treści: nawigacja i tło zostają widoczne, a
 * przewijanie działa normalnie. Padding dodaje layout `(app)`, więc tutaj go
 * nie dublujemy.
 */
export default function KadraLoading() {
  return (
    <div className="w-full max-w-4xl" aria-busy="true">
      <header className="mb-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 animate-pulse rounded-2xl border border-line bg-surface-2/70" />
            <div>
              <div className="mb-2 h-6 w-52 animate-pulse rounded-lg bg-surface-3" />
              <div className="h-3 w-32 animate-pulse rounded bg-surface-3/60" />
            </div>
          </div>
          <div className="h-10 w-10 animate-pulse rounded-full border border-line bg-surface-2/70" />
        </div>

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-11 w-32 animate-pulse rounded-2xl border border-line bg-surface-2/70"
            />
          ))}
        </div>
      </header>

      {/* Siatka kart zawodników — ten sam rytm co lista po wczytaniu. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface-1/80 p-3"
          >
            <div className="h-12 w-12 flex-shrink-0 animate-pulse rounded-xl bg-surface-3/80" />
            <div className="flex-1">
              <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-surface-3" />
              <div className="mb-1 h-3 w-1/2 animate-pulse rounded bg-surface-3/60" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-surface-3/40" />
            </div>
          </div>
        ))}
      </div>

      <p className="sr-only" role="status">
        Ładowanie kadry…
      </p>
    </div>
  );
}
