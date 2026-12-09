/**
 * Szkielet Ustawień.
 *
 * Ustawienia nie są „startem aplikacji”, tylko zwykłym wejściem w formularz,
 * więc fallback sekcji `(app)` — wordmark `talent.` na telefonie — czytał się
 * tu jak ponowne uruchomienie apki i nie zapowiadał kompletnie niczego.
 * Ten plik odwzorowuje realny układ strony: nagłówek z logo drużyny
 * (`PageHeader`) i karty (Wygląd, Powiadomienia, Twój profil…), więc treść
 * wskakuje w miejsca, które już stoją, bez przeskoku layoutu.
 *
 * Kształt jest jeden dla telefonu i desktopu — Ustawienia to jedna kolumna
 * (`max-w-4xl`) niezależnie od szerokości, więc nie ma czego rozdwajać.
 */
export default function UstawieniaLoading() {
  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-surface-2/70 animate-pulse lg:h-12 lg:w-12" />
            <div>
              <div className="mb-2 h-6 w-32 rounded-lg bg-surface-2/70 animate-pulse" />
              <div className="h-3 w-24 rounded bg-surface-2/50 animate-pulse" />
            </div>
          </div>
          <div className="h-10 w-10 rounded-full bg-surface-2/70 animate-pulse" />
        </div>
      </header>

      <div className="max-w-4xl space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-3xl border border-surface-2 bg-surface-1/90 p-6 md:p-8"
          >
            <div className="mb-6 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-surface-2/70 animate-pulse" />
              <div>
                <div className="mb-2 h-5 w-28 rounded bg-surface-2/70 animate-pulse" />
                <div className="h-3 w-52 rounded bg-surface-2/50 animate-pulse" />
              </div>
            </div>

            <div
              className="h-11 rounded-2xl bg-surface-2/50 animate-pulse"
              style={{ animationDelay: `${i * 80}ms` }}
            />
          </div>
        ))}

        {/* Przycisk „Wyloguj się” — ostatni element, zawsze widoczny. */}
        <div className="h-12 rounded-2xl border border-line bg-overlay-1 animate-pulse" />
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </div>
  );
}
