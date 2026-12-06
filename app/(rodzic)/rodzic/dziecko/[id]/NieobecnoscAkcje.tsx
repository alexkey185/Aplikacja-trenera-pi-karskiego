'use client';

import { useActionState } from 'react';
import { CalendarX2, Loader2, X } from 'lucide-react';
import { anulujNieobecnosc, zglosNieobecnosc, type NieobecnoscState } from '../../actions';
import { POWODY_NIEOBECNOSCI } from '@/lib/nieobecnosci';

const POLE =
  'w-full rounded-xl border border-line bg-surface-2/80 px-3 py-2 text-sm text-fg outline-none transition-colors focus:border-green-500/60';

/**
 * Rozwijane zgłoszenie nieobecności na konkretne zajęcia.
 * `<details>` daje rozwijanie bez JS — formularz startuje tylko po kliknięciu.
 */
export function ZglosNieobecnosc({
  zawodnikId,
  treningId,
}: {
  zawodnikId: number;
  treningId: number;
}) {
  const [state, formAction, isPending] = useActionState<NieobecnoscState, FormData>(
    zglosNieobecnosc,
    null,
  );

  if (state?.ok) {
    return (
      <p
        role="status"
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-green-400/40 bg-green-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-ok-soft"
      >
        {state.ok}
      </p>
    );
  }

  return (
    <details className="mt-2">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg border border-line bg-overlay-1 px-2.5 py-1.5 text-[11px] font-semibold text-fg-muted transition-colors hover:bg-surface-1 hover:text-warn-soft">
        <CalendarX2 className="h-3.5 w-3.5" aria-hidden />
        Zgłoś nieobecność
      </summary>

      <form
        action={formAction}
        className="mt-2 space-y-2.5 rounded-xl border border-line bg-surface-2/60 p-3"
      >
        <input type="hidden" name="zawodnikId" value={zawodnikId} />
        <input type="hidden" name="treningId" value={treningId} />

        <label className="block text-[10px] font-bold uppercase tracking-widest text-fg-muted">
          Powód
          <select name="powod" required defaultValue="choroba" className={`mt-1 ${POLE}`}>
            {POWODY_NIEOBECNOSCI.map((powod) => (
              <option key={powod.value} value={powod.value}>
                {powod.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-[10px] font-bold uppercase tracking-widest text-fg-muted">
          Komentarz (opcjonalnie)
          <textarea
            name="komentarz"
            rows={2}
            maxLength={500}
            placeholder="Np. gorączka, wizyta u lekarza…"
            className={`mt-1 resize-none ${POLE}`}
          />
        </label>

        {state?.error && (
          <p role="alert" className="text-[11px] font-semibold text-danger-strong">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500/90 px-3 py-1.5 text-[11px] font-bold text-fg transition-colors hover:bg-yellow-400 disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
          {isPending ? 'Zgłaszanie…' : 'Wyślij zgłoszenie'}
        </button>
      </form>
    </details>
  );
}

/** Anulowanie własnego, jeszcze nierozpatrzonego zgłoszenia. */
export function AnulujNieobecnosc({ id }: { id: string }) {
  const [state, formAction, isPending] = useActionState<NieobecnoscState, FormData>(
    anulujNieobecnosc,
    null,
  );

  return (
    <form action={formAction} className="inline-flex flex-col items-start gap-0.5">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger transition-colors hover:text-danger-strong disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        ) : (
          <X className="h-3 w-3" aria-hidden />
        )}
        Anuluj
      </button>
      {state?.error && (
        <span role="alert" className="text-[10px] text-danger-strong">
          {state.error}
        </span>
      )}
    </form>
  );
}
