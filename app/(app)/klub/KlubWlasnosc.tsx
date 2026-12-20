'use client';

import { useActionState, useState } from 'react';
import { CalendarOff, ImageUp, Loader2, Users } from 'lucide-react';
import {
  dodajOkresKlubu,
  ustawWspolnyHerb,
  type HerbState,
  type OkresKlubuState,
} from './actions';

type Druzyna = { id: string; nazwa: string };

function WyborDruzyn({
  druzyny,
  wybrane,
  onZmiana,
}: {
  druzyny: Druzyna[];
  wybrane: Set<string>;
  onZmiana: (nowe: Set<string>) => void;
}) {
  const wszystkie = druzyny.length > 0 && wybrane.size === druzyny.length;

  function przelacz(id: string) {
    const nowe = new Set(wybrane);
    if (nowe.has(id)) nowe.delete(id);
    else nowe.add(id);
    onZmiana(nowe);
  }

  return (
    <fieldset className="mt-3">
      <legend className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
        Drużyny
      </legend>
      <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-sm font-semibold text-fg">
        <input
          type="checkbox"
          checked={wszystkie}
          onChange={() =>
            onZmiana(wszystkie ? new Set<string>() : new Set(druzyny.map((d) => d.id)))
          }
          className="h-4 w-4 accent-ok-solid"
        />
        Wszystkie ({druzyny.length})
      </label>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {druzyny.map((druzyna) => (
          <label
            key={druzyna.id}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 text-sm text-fg-soft"
          >
            <input
              type="checkbox"
              name="druzyny"
              value={druzyna.id}
              checked={wybrane.has(druzyna.id)}
              onChange={() => przelacz(druzyna.id)}
              className="h-4 w-4 flex-shrink-0 accent-ok-solid"
            />
            <span className="truncate">{druzyna.nazwa}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Zakładka „Klub i Własność” — wspólne akcje masowe na zarządzanych drużynach:
 * jeden herb klubu i wspólne okresy wolne. Operacje idą przez akcje serwerowe,
 * które sprawdzają rolę kierownika w każdej wybranej drużynie i limitują tempo
 * (`enforceRateLimit`). Przekazanie własności stoi osobno (`PrzekazanieWlasnosci`).
 */
export function KlubWlasnosc({ druzyny }: { druzyny: Druzyna[] }) {
  const wszystkieIds = druzyny.map((d) => d.id);
  const [herbStan, herbAkcja, herbTrwa] = useActionState<HerbState, FormData>(
    ustawWspolnyHerb,
    null,
  );
  const [wybraneHerb, setWybraneHerb] = useState<Set<string>>(new Set(wszystkieIds));
  const [okresStan, okresAkcja, okresTrwa] = useActionState<OkresKlubuState, FormData>(
    dodajOkresKlubu,
    null,
  );
  const [wybraneOkres, setWybraneOkres] = useState<Set<string>>(new Set(wszystkieIds));

  const przycisk =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60';

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-2 flex items-center gap-2">
          <ImageUp className="h-4 w-4 text-fg-muted" aria-hidden />
          <h2 className="text-sm font-bold text-fg">Wspólny herb klubu</h2>
        </div>
        <p className="text-xs text-fg-muted">
          Jeden plik (PNG, JPG lub WEBP, maks. 2 MB) zostanie zapisany jako herb każdej
          zaznaczonej drużyny — herb pojawi się w nagłówkach, kalendarzu i na wydrukach.
        </p>
        <form action={herbAkcja} className="mt-3">
          <input
            type="file"
            name="logo"
            required
            accept="image/png,image/jpeg,image/webp"
            aria-label="Plik herbu klubu"
            className="block w-full cursor-pointer rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg-soft file:mr-3 file:rounded-lg file:border-0 file:bg-overlay-2 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-fg"
          />
          <WyborDruzyn
            druzyny={druzyny}
            wybrane={wybraneHerb}
            onZmiana={setWybraneHerb}
          />
          {herbStan?.error && (
            <p role="alert" className="mt-3 text-xs font-semibold text-danger-strong">
              {herbStan.error}
            </p>
          )}
          {herbStan?.ok && (
            <p role="status" className="mt-3 text-xs font-semibold text-ok">
              Herb zapisano dla {herbStan.druzyny}{' '}
              {herbStan.druzyny === 1 ? 'drużyny' : 'drużyn'}.
            </p>
          )}
          <button
            type="submit"
            disabled={herbTrwa || wybraneHerb.size === 0}
            className={`${przycisk} mt-3 w-full border border-line bg-overlay-1 text-fg hover:bg-overlay-2 sm:w-auto`}
          >
            {herbTrwa ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Users className="h-4 w-4" aria-hidden />
            )}
            Ustaw herb dla zaznaczonych drużyn
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
        <div className="mb-2 flex items-center gap-2">
          <CalendarOff className="h-4 w-4 text-fg-muted" aria-hidden />
          <h2 className="text-sm font-bold text-fg">Wspólne okresy wolne</h2>
        </div>
        <p className="text-xs text-fg-muted">
          Przerwa trafi do kalendarza każdej zaznaczonej drużyny (maksymalnie 366 dni).
        </p>
        <form action={okresAkcja} className="mt-3 space-y-3">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
              Nazwa przerwy
            </span>
            <input
              type="text"
              name="nazwa"
              required
              maxLength={80}
              placeholder="np. Ferie zimowe"
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-1 px-3 text-sm text-fg placeholder:text-fg-faint"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                Od
              </span>
              <input
                type="date"
                name="od"
                required
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-1 px-3 text-sm text-fg"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold uppercase tracking-widest text-fg-muted">
                Do
              </span>
              <input
                type="date"
                name="do_dnia"
                required
                className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-1 px-3 text-sm text-fg"
              />
            </label>
          </div>
          <WyborDruzyn
            druzyny={druzyny}
            wybrane={wybraneOkres}
            onZmiana={setWybraneOkres}
          />
          {okresStan?.error && (
            <p role="alert" className="text-xs font-semibold text-danger-strong">
              {okresStan.error}
            </p>
          )}
          {okresStan?.ok && (
            <p role="status" className="text-xs font-semibold text-ok">
              Przerwa zapisana dla {okresStan.druzyny}{' '}
              {okresStan.druzyny === 1 ? 'drużyny' : 'drużyn'}.
            </p>
          )}
          <button
            type="submit"
            disabled={okresTrwa || wybraneOkres.size === 0}
            className={`${przycisk} w-full border border-ok/40 bg-ok/15 text-ok hover:bg-ok/25 sm:w-auto`}
          >
            {okresTrwa && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Dodaj okres wolny
          </button>
        </form>
      </section>
    </div>
  );
}
