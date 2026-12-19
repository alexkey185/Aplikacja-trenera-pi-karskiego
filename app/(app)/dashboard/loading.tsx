/**
 * Szkielet pulpitu — telefon i desktop.
 *
 * Przejście z Kadry (albo Kalendarza) na Pulpit pokazuje teraz SZKIELET
 * DOCELOWEGO EKRANU, a nie wordmark `talent.`. Logo na cały ekran przy zwykłej
 * zmianie zakładki czytało się jak ponowne uruchomienie aplikacji: użytkownik
 * tracił orientację, gdzie jest, i widział markę zamiast odpowiedzi na
 * kliknięcie. Wordmark został tam, gdzie naprawdę znaczy „start aplikacji” —
 * na `/start`.
 *
 * Blok mobilny odwzorowuje realny układ mobilnego Pulpitu: niski wiersz
 * powitania z herbem, kartę „Dziś”, wiersze reszty tygodnia i dolne skróty
 * `Kadra` / `Plan`. Dzięki temu treść wskakuje w miejsca, które już stoją —
 * bez przeskoku layoutu. Wcześniej telefon dostawał siatkę siedmiu kolumn
 * z desktopu, która przy 360 px wypełniała cały ekran pulsującymi prostokątami.
 *
 * Od `md` zostaje szkielet dwukolumnowy: zapowiada układ tygodnia i zapobiega
 * przeskokowi, gdy wskoczą prawdziwe dane.
 */
export default function DashboardLoading() {
  return (
    <>
      {/* Telefon: powitanie, karta „Dziś”, a pod nią cztery dni okna
          „dziś + 4” — nagłówki dat z kartami wydarzeń oraz dni wolne
          (nagłówek daty i niski pasek `wolne`). */}
      <div className="md:hidden" aria-hidden="true">
        <div className="mb-3 flex items-center gap-3">
          <div className="h-11 w-11 flex-shrink-0 animate-pulse rounded-2xl bg-surface-2/70" />
          <div className="h-5 w-40 animate-pulse rounded bg-surface-2/70" />
        </div>

        <div className="mb-3 overflow-hidden rounded-2xl border-2 border-ok/30 bg-surface-1">
          <div className="h-9 animate-pulse bg-ok/15" />
          <div className="divide-y divide-line">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2.5 px-3 py-2.5">
                <div className="my-1 h-10 w-1 flex-shrink-0 animate-pulse rounded-full bg-surface-2/70" />
                <div className="h-4 w-10 animate-pulse rounded bg-surface-2/70" />
                <div className="min-w-0 flex-1">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-surface-2/60" />
                  <div className="mt-2 h-3 w-36 animate-pulse rounded bg-surface-2/40" />
                </div>
                {/* Trzy osobne kółka — ten sam kształt co `PigulkaFrekwencji`. */}
                <div className="flex flex-shrink-0 items-center gap-1">
                  {Array.from({ length: 3 }).map((__, k) => (
                    <div
                      key={k}
                      className="h-5 w-5 animate-pulse rounded-full border border-line bg-surface-2/60"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              {i % 2 === 1 ? (
                <>
                  <div className="h-3 w-32 animate-pulse rounded bg-surface-2/60" />
                  <div className="h-9 animate-pulse rounded-xl border border-line bg-surface-2/60" />
                </>
              ) : (
                <>
                  <div className="h-3 w-32 animate-pulse rounded bg-surface-2/60" />
                  <div className="h-14 animate-pulse rounded-2xl border border-line bg-surface-1/60" />
                </>
              )}
            </div>
          ))}
        </div>

        {/* Dolne skróty Kadra / Plan — mobilny Pulpit nie ma już pod nimi
            karty frekwencji ani listy nadchodzących wydarzeń. */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="h-11 animate-pulse rounded-xl border border-line bg-surface-2/60" />
          <div className="h-11 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        </div>
      </div>

      {/* Desktop: dwukolumnowy tydzień. */}
      <div className="relative hidden w-full overflow-hidden md:block">
        <div className="max-w-2xl">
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

            <div className="mb-4 flex items-center justify-between rounded-2xl border border-line bg-surface-1/70 p-3 backdrop-blur-md">
              <div className="h-10 w-10 animate-pulse rounded-xl bg-surface-2/70" />
              <div className="text-center">
                <div className="mx-auto mb-2 h-6 w-32 animate-pulse rounded-lg bg-surface-2/70" />
                <div className="mx-auto h-3 w-20 animate-pulse rounded bg-surface-2/50" />
              </div>
              <div className="h-10 w-10 animate-pulse rounded-xl bg-surface-2/70" />
            </div>
          </header>

          {/* Tydzień (7 dni zamiast miesiąca) */}
          <div className="mb-5 rounded-3xl border border-line bg-surface-1/80 p-4 backdrop-blur-md">
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="min-h-[180px] animate-pulse rounded-2xl bg-surface-2/40"
                  style={{ animationDelay: `${(i % 7) * 50}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="sr-only" role="status">
        Ładowanie…
      </p>
    </>
  );
}
