'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { KopiujWiadomosc } from '@/components/KopiujWiadomosc';
import { komunikatWydarzenia } from '@/lib/komunikat-wydarzenia';
import { odwolajWydarzenie, przywrocWydarzenie } from '../../actions';
import { POWOD_ODWOLANIA_MAX } from '@/lib/schemas';

/**
 * Szybkie powody odwołania — jedno kliknięcie zamiast pisania na telefonie
 * przy boisku. Pole „Powód” zostaje pod nimi, więc trener może dopisać własny
 * albo wybrać preset i dopisać szczegół („Pogoda — burza”).
 */
const PRESETY_POWODU = ['Pogoda', 'Brak boiska / sali', 'Sprawy organizacyjne'] as const;

/**
 * Panel „Odwołaj zajęcia” na ekranie edycji wydarzenia.
 *
 * Odwołanie to nie to samo co usunięcie: wydarzenie zostaje w kalendarzu
 * z plakietką ODWOŁANE, a rodzice dostają push (poza osobą, która kliknęła).
 * Dlatego akcja jest oddzielona od formularza edycji i wymaga potwierdzenia —
 * jedno kliknięcie „Zapisz zmiany” nie może odwołać treningu.
 *
 * Dla odwołanego terminu ten sam panel pokazuje „Przywróć zajęcia”: rodzic
 * dostaje wtedy push z tym samym tagiem co odwołanie, więc stary alert
 * „Zajęcia odwołane” znika z paska powiadomień.
 */
export function OdwolajZajecia({
  id,
  odwolany,
  powodOdwolania,
  typ,
  data,
  godzina,
}: {
  id: number;
  odwolany: boolean;
  powodOdwolania: string | null;
  typ: string;
  data: string;
  godzina: string | null;
}) {
  const router = useRouter();
  const [powod, setPowod] = useState(powodOdwolania ?? '');
  const [zajete, setZajete] = useState(false);
  const [potwierdzenie, setPotwierdzenie] = useState(false);

  const odwolaj = async () => {
    setZajete(true);
    try {
      const wynik = await odwolajWydarzenie(id, powod);
      setPotwierdzenie(false);
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      router.refresh();
    } catch (err) {
      console.error(err);
      setPotwierdzenie(false);
      toast.error('Nie udało się odwołać zajęć', {
        description: err instanceof Error ? err.message : 'Nieznany błąd',
      });
    } finally {
      setZajete(false);
    }
  };

  const przywroc = async () => {
    setZajete(true);
    try {
      const wynik = await przywrocWydarzenie(id);
      if ('error' in wynik) {
        toast.error(wynik.error);
        return;
      }
      toast.success(wynik.message);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Nie udało się przywrócić zajęć', {
        description: err instanceof Error ? err.message : 'Nieznany błąd',
      });
    } finally {
      setZajete(false);
    }
  };

  if (odwolany) {
    return (
      <section className="mt-4 rounded-3xl border border-danger-pill-line bg-danger-pill-bg p-4 animate-fadeIn sm:p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-danger-strong">
          <Ban className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
          Te zajęcia są odwołane
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">
          {powodOdwolania
            ? `Powód podany rodzicom: ${powodOdwolania}`
            : 'Rodzice widzą plakietkę ODWOŁANE i nie mogą zgłaszać obecności.'}
        </p>
        <button
          type="button"
          onClick={przywroc}
          disabled={zajete}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-60"
        >
          <RotateCcw className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
          {zajete ? 'Przywracanie…' : 'Przywróć zajęcia'}
        </button>
        {/* Rodzice bez pusha (albo z wyłączonymi powiadomieniami) dowiedzą się
            z czatu drużyny — trener kopiuje gotową treść jednym kliknięciem. */}
        <div className="mt-2 flex flex-wrap gap-2">
          <KopiujWiadomosc
            tekst={komunikatWydarzenia({
              typ,
              data,
              godzina,
              odwolany: true,
              powodOdwolania,
            })}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-3xl border border-line bg-surface-1/80 p-4 animate-fadeIn sm:p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-fg">
        <Ban className="h-4 w-4 flex-shrink-0 text-danger" aria-hidden="true" />
        Odwołaj zajęcia
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-fg-muted">
        Wydarzenie zostanie w kalendarzu z plakietką ODWOŁANE, a rodzice dostaną
        powiadomienie push. Deklaracje obecności na ten termin zostaną zablokowane.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETY_POWODU.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setPowod(preset)}
            aria-pressed={powod === preset}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              powod === preset
                ? 'border-danger-pill-line bg-danger-pill-bg text-danger-strong'
                : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Powód (opcjonalnie)
        </span>
        <input
          type="text"
          value={powod}
          onChange={(e) => setPowod(e.target.value)}
          maxLength={POWOD_ODWOLANIA_MAX}
          placeholder="np. Burza nad boiskiem"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-xl border border-line bg-overlay-1 px-3 py-2 text-base text-fg placeholder:text-fg-faint md:text-sm"
        />
      </label>

      <button
        type="button"
        onClick={() => setPotwierdzenie(true)}
        disabled={zajete}
        className="mt-3 inline-flex items-center gap-2 rounded-xl border border-danger-pill-line bg-danger-pill-bg px-3 py-2 text-xs font-bold text-danger-strong transition-colors hover:bg-danger-solid hover:text-on-danger disabled:opacity-60"
      >
        <Ban className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        Odwołaj zajęcia
      </button>
      {/* „Odwołaj (pogoda)” = ten sam przepływ co przycisk wyżej, tylko z gotowym
          powodem. Wciąż pyta o potwierdzenie — odwołanie nie może się zapisać
          przypadkowym tapnięciem. */}
      <button
        type="button"
        onClick={() => {
          setPowod('Pogoda — zajęcia odwołane');
          setPotwierdzenie(true);
        }}
        disabled={zajete}
        className="mt-2 ml-2 inline-flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg disabled:opacity-60"
      >
        Odwołaj (pogoda)
      </button>

      <ConfirmDialog
        open={potwierdzenie}
        title="Odwołać te zajęcia?"
        variant="warning"
        confirmLabel={zajete ? 'Odwoływanie…' : 'Odwołaj'}
        cancelLabel="Anuluj"
        loading={zajete}
        message="Rodzice dostaną powiadomienie push o odwołaniu zajęć. Wydarzenie zostanie w kalendarzu z plakietką ODWOŁANE."
        onCancel={() => setPotwierdzenie(false)}
        onConfirm={() => void odwolaj()}
      />
    </section>
  );
}

