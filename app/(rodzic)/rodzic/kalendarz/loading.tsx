/**
 * Szkielet ładowania kalendarza rodzica.
 *
 * Odwzorowuje układ `/rodzic/kalendarz`: pasek wyboru miesiąca, siatkę
 * 7 kolumn i listę wydarzeń pod spodem. Dzięki temu po tapnięciu „Kalendarz”
 * w dolnej nawigacji ekran przełącza się natychmiast (zanim RSC doniesie dane
 * z Supabase), a treść wskakuje w miejsca, które już stoją.
 *
 * Wyłącznie tokeny powierzchni i ramek (`bg-surface-1`, `bg-surface-2`,
 * `border-line`) — w obu motywach szkielet wygląda jak niedokończona karta.
 */
export default function RodzicKalendarzLoading() {
  return (
    <div className="w-full" aria-busy="true">
      <header className="mb-5 animate-pulse">
        <div className="h-8 w-40 rounded-lg bg-surface-2 md:h-9" />
        <div className="mt-2 h-3 w-full max-w-md rounded bg-surface-2" />
      </header>

      {/* Układ 2-kolumnowy `lg` — ten sam, co w gotowym kalendarzu (Opcja C):
          po lewej belka miesiąca + siatka, po prawej panel wybranego dnia. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
        <section className="mb-5 -mx-1 rounded-3xl border border-line bg-surface-1 p-1 animate-pulse sm:mx-0 sm:p-3 md:p-4 lg:mb-0">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-[44px] w-[44px] flex-shrink-0 rounded-xl border border-line bg-surface-2 sm:h-9 sm:w-9" />
            <div className="mx-auto h-4 w-32 rounded bg-surface-2" />
            <div className="h-[44px] w-[44px] flex-shrink-0 rounded-xl border border-line bg-surface-2 sm:h-9 sm:w-9" />
          </div>

          <div className="mb-0.5 grid grid-cols-7 gap-0.5 sm:mb-1 sm:gap-1">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-5 rounded bg-surface-2" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-xl bg-surface-2" />
            ))}
          </div>
        </section>

        <aside className="hidden animate-pulse rounded-3xl border border-line bg-surface-1 p-4 lg:block">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-surface-2" />
            <div className="min-w-0 flex-1">
              <div className="h-4 w-40 rounded bg-surface-2" />
              <div className="mt-2 h-3 w-24 rounded bg-surface-2" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-20 rounded-2xl border border-line bg-surface-2" />
            ))}
          </div>
        </aside>
      </div>

      <div className="mb-3 flex items-center gap-2 animate-pulse">
        <div className="h-3.5 w-3.5 rounded-full bg-surface-2" />
        <div className="h-3 w-44 rounded bg-surface-2" />
      </div>

      <div className="space-y-3 animate-pulse">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-line bg-surface-1 px-4 py-3"
          >
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 flex-shrink-0 rounded-xl bg-surface-2" />
              <div className="min-w-0 flex-1">
                <div className="h-4 w-24 rounded-full bg-surface-2" />
                <div className="mt-2 h-4 w-2/3 rounded bg-surface-2" />
                <div className="mt-2 h-3 w-1/2 rounded bg-surface-2" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="sr-only" role="status">
        Ładowanie kalendarza…
      </p>
    </div>
  );
}