'use client';

import { useActionState, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Loader2, Palmtree, Plus, Trash2, Users } from 'lucide-react';
import { FormField } from '@/components/FormField';
import { ZakresDat } from '@/components/ZakresDat';
import { getDzisISO } from '@/lib/dates';
import {
  etykietaDruzyn,
  grupujOkresy,
  opisZakresu,
  type DruzynaSkrot,
  type OkresWolny,
} from '@/lib/okresy-wolne';
import { dodajOkresWolny, usunOkresWolny, type OkresWolnyState } from './okresy-wolne/actions';

/**
 * Panel „Okresy wolne”: lista przerw + formularz nowej.
 *
 * Trener wpisuje zakres (np. wakacje, ferie), a kalendarz maluje te dni na
 * pomarańczowo i pokazuje przerwę także w szczegółach dnia.
 *
 * Od grudnia 2026 panel stoi na własnej trasie (`/kalendarz/okresy-wolne`),
 * a nie kartą w prawej kolumnie kalendarza: karta rozpychała kolumnę w dół
 * (przy 2–3 wydarzeniach w dniu i na telefonie, gdzie lądowała pod siatką)
 * i dublowała żółty baner przerwy z panelu dnia. Na stronie formularz jest
 * rozwinięty od razu (`domyslnieOtwarty`), bo tam to główna czynność.
 *
 * Formularz pyta WPROST, kogo przerwa dotyczy: „Wszystkie drużyny” (domyślnie)
 * albo wybrane drużyny z listy checkboxów. Wcześniej przerwa leciała po cichu
 * tylko do drużyny aktywnej w nagłówku — trener wpisywał ferie, a w kalendarzu
 * drugiej drużyny nie było nic i nie wiedział dlaczego. Kalendarz pokazuje
 * przerwy tej drużyny, którą wybrał w przełączniku.
 *
 * Zakres dni wybiera `ZakresDat` — jeden kalendarz (arkusz od dołu ekranu)
 * zamiast dwóch osobnych `DatePicker`ów, które na telefonie wyskakiwały nad
 * formularzem i pozwalały ustawić koniec przed początkiem.
 */
export function OkresyWolnePanel({
  okresy,
  druzyny,
  aktywnaDruzynaId,
  domyslnieOtwarty = false,
  filtrDruzyny = null,
}: {
  /** Lista przerw do pokazania — w kalendarzu już przefiltrowana filtrem Planu. */
  okresy: readonly OkresWolny[];
  /** Wszystkie drużyny trenera — z nich wybiera zakres przerwy. */
  druzyny: readonly DruzynaSkrot[];
  /** Drużyna z nagłówka: domyślnie zaznaczona przy trybie „wybrane”. */
  aktywnaDruzynaId: string;
  /** Czy formularz ma być rozwinięty po wejściu (dedykowana strona: tak). */
  domyslnieOtwarty?: boolean;
  /** Etykieta drużyny z filtra Planu (np. `2014`) albo `null` = bez filtra. */
  filtrDruzyny?: string | null;
}) {
  // Lista pokazuje JEDEN wpis na przerwę, choć w bazie stoi po wierszu na
  // drużynę — dlatego grupujemy po nazwie i zakresie.
  const grupy = useMemo(() => grupujOkresy(okresy), [okresy]);

  const dzis = getDzisISO();
  const [od, setOd] = useState(dzis);
  const [doDnia, setDoDnia] = useState(dzis);
  const [zakres, setZakres] = useState<'wszystkie' | 'wybrane'>('wszystkie');
  const [wybrane, setWybrane] = useState<string[]>(() => [aktywnaDruzynaId]);
  // Zmiana `key` czyści pola po udanym zapisie — `useActionState` nie resetuje
  // formularza sam, a bez tego trener wpisywałby kolejny okres na starych datach.
  const [kluczFormularza, setKluczFormularza] = useState(0);
  /**
   * Rozwinięcie formularza trzymamy w stanie, a nie w atrybucie `open` bez
   * wartości: przy re-renderze (np. po odpowiedzi serwera) React nie może
   * zamknąć panelu, który trener właśnie otworzył.
   */
  const [formularzOtwarty, setFormularzOtwarty] = useState(domyslnieOtwarty);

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
        setZakres('wszystkie');
        setWybrane([aktywnaDruzynaId]);
        setKluczFormularza((k) => k + 1);
      }
      return wynik;
    },
    {},
  );

  function przelaczDruzyne(id: string) {
    setWybrane((poprzednie) =>
      poprzednie.includes(id) ? poprzednie.filter((wartosc) => wartosc !== id) : [...poprzednie, id],
    );
  }

  return (
    <section className="rounded-2xl border border-line bg-surface-1/80 p-3">
      <header className="flex items-center gap-2">
        <Palmtree className="w-4 h-4 text-warn flex-shrink-0" />
        <h3 className="flex-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Okresy wolne
        </h3>
        {grupy.length > 0 && (
          <span className="text-[10px] font-semibold text-fg-muted">{grupy.length}</span>
        )}
      </header>

      {grupy.length === 0 ? (
        <p className="mt-1.5 text-[11px] text-fg-muted">
          {filtrDruzyny
            ? `Brak okresów wolnych dla drużyny ${filtrDruzyny}.`
            : 'Zaznacz wakacje albo ferie — dni będą widoczne jako przerwa, a nie brak planu.'}
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {grupy.map((grupa) => (
            <li
              key={grupa.klucz}
              className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-2 py-1.5"
            >
              <span className="flex-1 min-w-0">
                <span className="block truncate text-[12px] font-semibold text-fg">
                  {grupa.nazwa}
                </span>
                <span className="block text-[10px] text-fg-muted tabular-nums">
                  {opisZakresu(grupa.od, grupa.do_dnia)}
                </span>
                {/* Podpis drużyn — bez niego trener nie wie, czy przerwa
                    dotyczy tylko tej drużyny z nagłówka, czy wszystkich. */}
                <span
                  className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[10px] font-medium text-fg-faint"
                  title={grupa.druzynyIds
                    .map((id) => druzyny.find((druzyna) => druzyna.id === id)?.nazwa ?? 'Drużyna')
                    .join(', ')}
                >
                  <Users aria-hidden="true" className="h-3 w-3 flex-shrink-0" />
                  <span className="truncate">{etykietaDruzyn(grupa.druzynyIds, druzyny)}</span>
                </span>
              </span>
              {/* Wszystkie wiersze grupy — przerwa „dla wszystkich drużyn” to
                  kilka rekordów, więc kasujemy całą grupę jednym formularzem. */}
              <form action={usunOkresWolny}>
                {grupa.ids.map((id) => (
                  <input key={id} type="hidden" name="id" value={id} />
                ))}
                <button
                  type="submit"
                  aria-label={`Usuń okres ${grupa.nazwa}`}
                  className="flex items-center justify-center rounded-md p-1.5 text-fg-faint hover:text-danger hover:bg-danger/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <details
        className="mt-2 group"
        open={formularzOtwarty}
        onToggle={(zdarzenie) => setFormularzOtwarty(zdarzenie.currentTarget.open)}
      >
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

          {/* Jeden kalendarz na cały zakres: dwa osobne `DatePicker`y w gridzie
              2-kolumnowym wysypywały panel 300 px nad formularz na telefonie
              i pozwalały ustawić koniec przed początkiem. */}
          <ZakresDat
            od={od}
            doDnia={doDnia}
            onChange={(nowy) => {
              setOd(nowy.od);
              setDoDnia(nowy.doDnia);
            }}
            etykieta="Zakres (od – do)"
          />

          {/* Kogo dotyczy przerwa — informacja jest częścią formularza, bo
              wcześniej wybór drużyny był ukryty w nagłówku ekranu. */}
          <fieldset className="rounded-lg border border-line bg-overlay-1 p-2">
            <legend className="px-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              Dotyczy
            </legend>

            <label className="flex items-center gap-2 text-[12px] font-semibold text-fg">
              <input
                type="radio"
                name="zakres"
                value="wszystkie"
                checked={zakres === 'wszystkie'}
                onChange={() => setZakres('wszystkie')}
                className="accent-green-500"
              />
              Wszystkie drużyny
              <span className="font-medium text-fg-muted">({druzyny.length})</span>
            </label>

            <label className="mt-1 flex items-center gap-2 text-[12px] font-semibold text-fg">
              <input
                type="radio"
                name="zakres"
                value="wybrane"
                checked={zakres === 'wybrane'}
                onChange={() => setZakres('wybrane')}
                className="accent-green-500"
              />
              Wybrane drużyny
            </label>

            {zakres === 'wybrane' && (
              <div className="mt-1.5 space-y-1 border-t border-line pt-1.5">
                {druzyny.map((druzyna) => (
                  <label
                    key={druzyna.id}
                    className="flex items-center gap-2 text-[12px] font-medium text-fg-soft"
                  >
                    <input
                      type="checkbox"
                      name="druzyny"
                      value={druzyna.id}
                      checked={wybrane.includes(druzyna.id)}
                      onChange={() => przelaczDruzyne(druzyna.id)}
                      className="accent-green-500"
                    />
                    <span className="truncate">{druzyna.nazwa}</span>
                  </label>
                ))}
              </div>
            )}

            <p className="mt-1.5 text-[10px] leading-relaxed text-fg-muted">
              {filtrDruzyny
                ? `Kalendarz i ta lista pokazują teraz przerwy drużyny ${filtrDruzyny} — kliknij „Wszystkie” pod siatką, żeby zobaczyć wszystkie drużyny.`
                : 'Kalendarz maluje przerwy wszystkich Twoich drużyn. Wybierz pigułkę drużyny pod siatką, żeby zawęzić plan i tę listę do jednej drużyny.'}
            </p>
          </fieldset>

          {stan.error && <p className="text-[11px] text-danger">{stan.error}</p>}
          {stan.ok && (
            <p className="text-[11px] font-semibold text-ok">
              Zapisano przerwę{' '}
              {stan.druzyny === druzyny.length
                ? `dla wszystkich drużyn (${druzyny.length}).`
                : stan.druzyny === 1
                  ? 'dla 1 drużyny.'
                  : `dla ${stan.druzyny ?? 0} drużyn.`}
            </p>
          )}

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
