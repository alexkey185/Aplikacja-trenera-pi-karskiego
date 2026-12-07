'use client';

import { useActionState, useState } from 'react';
import { Check, CircleCheck, Clock, Loader2, X } from 'lucide-react';
import { POWODY_NIEOBECNOSCI, type StatusNieobecnosci } from '@/lib/nieobecnosci';
import { anulujNieobecnosc, zglosNieobecnosc, type NieobecnoscState } from './actions';

/**
 * Obecny / Nieobecny prosto z listy „Najbliższe wydarzenia”.
 *
 * Wcześniej jedyną drogą do zgłoszenia była karta zawodnika (link → formularz
 * z powodem i komentarzem). Rodzic robi to jednak w biegu — na przystanku,
 * w szatni — więc panel daje mu dwa przyciski wielkości palca i powód do
 * wyboru jednym kliknięciem.
 *
 * „Obecny” nie tworzy rekordu: w bazie (`zgloszenia_nieobecnosci`) istnieją
 * tylko nieobecności, a brak zgłoszenia znaczy „będzie”. Dlatego gdy
 * nieobecność jest już zgłoszona, ten sam przycisk ją cofa — rodzic nie musi
 * szukać osobnego „Anuluj”.
 *
 * Formularz wysyła się także bez JS (przyciski powodu to zwykłe `submit`
 * z `name="powod"`), a `useActionState` dokłada stan oczekiwania i błędy.
 */
const PRZYCISK =
  'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60';

export function ObecnoscSzybka({
  zawodnikId,
  treningId,
  imie,
  zgloszenieId,
  status,
  moznaZglosic,
}: {
  zawodnikId: number;
  treningId: number;
  imie: string;
  zgloszenieId: string | null;
  status: StatusNieobecnosci | null;
  /** `false`, gdy zajęcia już się zaczęły — wtedy obecność zapisuje trener. */
  moznaZglosic: boolean;
}) {
  const [zglosState, zglosAkcja, zglaszanie] = useActionState<NieobecnoscState, FormData>(
    zglosNieobecnosc,
    null,
  );
  const [anulujState, anulujAkcja, anulowanie] = useActionState<NieobecnoscState, FormData>(
    anulujNieobecnosc,
    null,
  );
  const [powodOtwarty, setPowodOtwarty] = useState(false);

  // Decyzja trenera jest ostateczna — akcja i tak blokuje anulowanie
  // rozpatrzonego zgłoszenia, więc nie pokazujemy martwego przycisku.
  if (status === 'zaakceptowane') {
    return (
      <p className="inline-flex min-h-11 flex-1 items-center gap-1.5 rounded-xl border border-green-400/40 bg-green-500/15 px-3 text-[11px] font-bold text-ok-soft">
        <CircleCheck className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
        Nieobecność zaakceptowana
      </p>
    );
  }

  if (zgloszenieId && status === 'zgloszone') {
    return (
      <div className="flex flex-1 flex-col gap-1.5">
        <div className="flex items-stretch gap-2">
          <p className="inline-flex min-h-11 flex-1 items-center gap-1.5 rounded-xl border border-yellow-400/40 bg-yellow-500/15 px-3 text-[11px] font-bold text-warn-soft">
            <Clock className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
            Nieobecność zgłoszona
          </p>
          <form action={anulujAkcja} className="flex flex-1 items-stretch">
            <input type="hidden" name="id" value={zgloszenieId} />
            <button
              type="submit"
              disabled={anulowanie}
              aria-pressed="true"
              title={`Cofnij zgłoszenie nieobecności (${imie})`}
              className={`${PRZYCISK} border-green-500/50 bg-green-500/20 text-ok-soft hover:bg-green-500/30`}
            >
              {anulowanie ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden />
              )}
              Obecny
            </button>
          </form>
        </div>
        {anulujState?.error && (
          <p role="alert" className="text-[11px] font-semibold text-danger-strong">
            {anulujState.error}
          </p>
        )}
      </div>
    );
  }

  if (!moznaZglosic) {
    return (
      <p className="inline-flex min-h-11 flex-1 items-center gap-1.5 rounded-xl border border-line bg-overlay-1 px-3 text-[11px] font-semibold text-fg-muted">
        Zajęcia już się zaczęły — obecność zapisuje trener.
      </p>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div className="flex items-stretch gap-2">
        {/* Stan domyślny: brak zgłoszenia = dziecko będzie. Przycisk jest
            zaznaczony (aria-pressed) i nie zmienia danych — jest widoczną
            odpowiedzią na pytanie „czy będzie?”. */}
        <button
          type="button"
          aria-pressed="true"
          title={`${imie} będzie na zajęciach`}
          className={`${PRZYCISK} border-green-500/50 bg-green-500/15 text-ok-soft`}
        >
          <Check className="h-3.5 w-3.5" aria-hidden />
          Obecny
        </button>
        <button
          type="button"
          aria-pressed={powodOtwarty}
          onClick={() => setPowodOtwarty((otwarty) => !otwarty)}
          className={`${PRZYCISK} border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-warn-soft`}
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          Nieobecny
        </button>
      </div>

      {powodOtwarty && (
        <form
          action={zglosAkcja}
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface-2/60 p-2"
        >
          <input type="hidden" name="zawodnikId" value={zawodnikId} />
          <input type="hidden" name="treningId" value={treningId} />
          <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
            Powód
          </span>
          {POWODY_NIEOBECNOSCI.map((powod) => (
            <button
              key={powod.value}
              type="submit"
              name="powod"
              value={powod.value}
              disabled={zglaszanie}
              className="inline-flex min-h-9 items-center rounded-lg border border-yellow-400/40 bg-yellow-500/15 px-2.5 text-[11px] font-semibold text-warn-soft transition-colors hover:bg-yellow-500/25 disabled:opacity-50"
            >
              {powod.label}
            </button>
          ))}
          {zglaszanie && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-warn-soft" aria-hidden />
          )}
        </form>
      )}

      {zglosState?.error && (
        <p role="alert" className="text-[11px] font-semibold text-danger-strong">
          {zglosState.error}
        </p>
      )}
    </div>
  );
}

