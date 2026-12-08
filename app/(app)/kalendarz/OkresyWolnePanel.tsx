'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { CalendarDays, Loader2, Palmtree, Plus, Trash2 } from 'lucide-react';
import { DatePicker } from '@/components/DatePicker';
import { FormField } from '@/components/FormField';
import { getDzisISO } from '@/lib/dates';
import { opisZakresu, sortujOkresy, type OkresWolny } from '@/lib/okresy-wolne';
import { dodajOkresWolny, usunOkresWolny, type OkresWolnyState } from './okresy-wolne/actions';

/**
 * Panel „Okresy wolne” pod kalendarzem.
 *
 * Trener wpisuje zakres (np. wakacje, ferie), a kalendarz maluje te dni na
 * pomarańczowo i pokazuje przerwę także w szczegółach dnia. Formularz jest
 * zwinięty do jednego linku, bo to funkcja używana kilka razy w roku i nie
 * powinna zabierać miejsca na co dzień.
 */
export function OkresyWolnePanel({ okresy }: { okresy: readonly OkresWolny[] }) {
  const uporzadkowane = sortujOkresy(okresy);

  const dzis = getDzisISO();
  const [od, setOd] = useState(dzis);
  const [doDnia, setDoDnia] = useState(dzis);
  // Zmiana `key` czyści pola po udanym zapisie — `useActionState` nie resetuje
  // formularza sam, a bez tego trener wpisywałby kolejny okres na starych datach.
  const [kluczFormularza, setKluczFormularza] = useState(0);

  /**
   * Reset robimy w akcji, a nie w `useEffect`: efekt na zmianę `stan` wywoływał
   * dodatkowy render po każdym zapisie (i ostrzeżenie react-hooks). Tutaj
   * `setState` leci już po odpowiedzi serwera, więc jest bezpieczny.
   */
  const [stan, formAction] = useActionState<OkresWolnyState, FormData>(
    async (poprzedni, formData) => {
      const wynik = await dodajOkresWolny(poprzedni, formData);
      if (wynik.ok) {
        setOd(dzis);
        setDoDnia(dzis);
        setKluczFormularza((k) => k + 1);
      }
      return wynik;
    },
    {},
  );

  return (
    <section className="rounded-2xl border border-line bg-surface-1/80 p-3">
      <header className="flex items-center gap-2">
        <Palmtree className="w-4 h-4 text-warn flex-shrink-0" />
        <h3 className="flex-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Okresy wolne
        </h3>
        {uporzadkowane.length > 0 && (
          <span className="text-[10px] font-semibold text-fg-muted">{uporzadkowane.length}</span>
        )}
      </header>

      {uporzadkowane.length === 0 ? (
        <p className="mt-1.5 text-[11px] text-fg-muted">
          Zaznacz wakacje albo ferie — dni będą widoczne jako przerwa, a nie brak planu.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {uporzadkowane.map((okres) => (
            <li
              key={okres.id}
              className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-2 py-1.5"
            >
              <span className="flex-1 min-w-0">
                <span className="block truncate text-[12px] font-semibold text-fg">{okres.nazwa}</span>
                <span className="block text-[10px] text-fg-muted tabular-nums">
                  {opisZakresu(okres.od, okres.do_dnia)}
                </span>
              </span>
              <form action={usunOkresWolny}>
                <input type="hidden" name="id" value={okres.id} />
                <button
                  type="submit"
                  aria-label={`Usuń okres ${okres.nazwa}`}
                  className="flex items-center justify-center rounded-md p-1.5 text-fg-faint hover:text-danger hover:bg-danger/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-2 group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-semibold text-ok hover:text-green-400 transition-colors">
          <Plus className="w-3.5 h-3.5" />
          Dodaj okres wolny
        </summary>

        <form key={kluczFormularza} action={formAction} className="mt-2.5 space-y-2">
          <FormField icon={Palmtree} label="Nazwa" required>
            <input
              type="text"
              name="nazwa"
              required
              maxLength={80}
              placeholder="np. Wakacje letnie"
              className="w-full bg-transparent py-2 text-sm text-fg placeholder:text-fg-faint focus:outline-none"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-2">
            <FormField icon={CalendarDays} label="Od" required>
              <DatePicker name="od" value={od} onChange={setOd} required />
            </FormField>
            <FormField icon={CalendarDays} label="Do" required>
              <DatePicker name="do_dnia" value={doDnia} onChange={setDoDnia} required />
            </FormField>
          </div>

          {stan.error && <p className="text-[11px] text-danger">{stan.error}</p>}

          <PrzyciskDodaj />
        </form>
      </details>
    </section>
  );
}

function PrzyciskDodaj() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-green-500 px-3 py-2 text-[11px] font-bold text-fg transition-colors hover:bg-green-400 disabled:opacity-60"
    >
      {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
      {pending ? 'Zapisywanie…' : 'Zapisz okres'}
    </button>
  );
}
