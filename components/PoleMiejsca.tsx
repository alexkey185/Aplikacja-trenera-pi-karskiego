'use client';

import { useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, MapPin, X } from 'lucide-react';

import { FormField } from '@/components/FormField';
import {
  filtrujObiekty,
  wpiszMiejsce,
  wybierzObiekt,
  wyczyscMiejsce,
  type ObiektDoWyboru,
  type StanMiejsca,
} from '@/lib/obiekty';

/**
 * Pole „Miejsce” z podpowiedziami z bazy obiektów (`public.obiekty`).
 *
 * Świadomie NIE używamy natywnej listy podpowiedzi przeglądarki: nie da się w niej pokazać
 * drugiej linii z adresem ani plakietki „Domowy”, a Safari na iOS wyświetla
 * je jako systemową listę, która przykrywa formularz.
 *
 * Zasada, której pilnuje `wpiszMiejsce()`: każda ręczna zmiana tekstu zeruje
 * `obiekt_id`. Dzięki temu do bazy nigdy nie trafi sprzeczna para
 * (stary obiekt, nowy tekst).
 */
export function PoleMiejsca({
  obiekty,
  miejscePoczatkowe,
  obiektIdPoczatkowy = null,
  label,
  linkZarzadzania,
  idPola = 'miejsce',
}: {
  obiekty: ObiektDoWyboru[];
  miejscePoczatkowe: string | null;
  obiektIdPoczatkowy?: string | null;
  /** „Miejsce” albo „Miejsce rozgrywki” (mecz/sparing). */
  label: string;
  /** Link „Zarządzaj obiektami →” — tylko dla kierownika drużyny. */
  linkZarzadzania?: string | null;
  /** Id inputa — formularz może mieć więcej niż jedno takie pole. */
  idPola?: string;
}) {
  const [stan, setStan] = useState<StanMiejsca>({
    tekst: miejscePoczatkowe ?? '',
    obiektId: obiektIdPoczatkowy,
  });
  const [otwarte, setOtwarte] = useState(false);
  const [aktywny, setAktywny] = useState(0);
  const kontener = useRef<HTMLDivElement>(null);
  const listaId = useId();

  const wybrany = stan.obiektId ? obiekty.find((o) => o.id === stan.obiektId) ?? null : null;
  const podpowiedzi = useMemo(() => filtrujObiekty(obiekty, stan.tekst), [obiekty, stan.tekst]);

  const mapa = wybrany?.maps_url?.trim()
    ? wybrany.maps_url.trim()
    : stan.tekst.trim()
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stan.tekst.trim())}`
      : null;

  const wybierz = (obiekt: ObiektDoWyboru) => {
    setStan(wybierzObiekt(obiekt));
    setOtwarte(false);
  };

  const obsluzKlawisz = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOtwarte(true);
      setAktywny((i) => Math.min(i + 1, Math.max(podpowiedzi.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAktywny((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && otwarte && podpowiedzi[aktywny]) {
      e.preventDefault();
      wybierz(podpowiedzi[aktywny]);
    } else if (e.key === 'Escape') {
      setOtwarte(false);
    }
  };

  return (
    <FormField icon={MapPin} label={label}>
      <div
        ref={kontener}
        className="relative"
        onBlur={(e) => {
          // Zamykamy dopiero po wyjściu z całego pola (klik w opcję listy
          // też jest „wewnątrz”), inaczej lista znikałaby przed wyborem.
          if (!kontener.current?.contains(e.relatedTarget as Node | null)) setOtwarte(false);
        }}
      >
        <input type="hidden" name="obiekt_id" value={stan.obiektId ?? ''} />

        <div className="flex items-center gap-1.5 w-full min-w-0">
          <input
            id={idPola}
            name="miejsce"
            value={stan.tekst}
            onChange={(e) => {
              setStan(wpiszMiejsce(e.target.value));
              setAktywny(0);
              setOtwarte(true);
            }}
            onFocus={() => setOtwarte(true)}
            onClick={() => setOtwarte(true)}
            onKeyDown={obsluzKlawisz}
            placeholder="np. Boisko Orlik"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={otwarte}
            aria-controls={listaId}
            aria-autocomplete="list"
            aria-activedescendant={
              otwarte && podpowiedzi[aktywny] ? `${listaId}-${podpowiedzi[aktywny].id}` : undefined
            }
            className="flex-1 bg-transparent border-0 outline-none text-fg placeholder:text-fg-faint py-2 min-w-0 min-h-[44px] text-base md:text-sm"
          />
          {(stan.tekst || stan.obiektId) && (
            <button
              type="button"
              onClick={() => {
                setStan(wyczyscMiejsce());
                setOtwarte(false);
              }}
              aria-label="Wyczyść miejsce"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-overlay-1 hover:bg-overlay-2 border border-line flex items-center justify-center text-fg-muted hover:text-fg transition-all flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {mapa && (
            <a
              href={mapa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Otwórz w Google Maps"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-overlay-1 hover:bg-ok-pill-bg border border-line flex items-center justify-center text-fg-muted hover:text-ok transition-all flex-shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
        {otwarte && (
          <ul
            id={listaId}
            role="listbox"
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface-1 p-1 shadow-lg"
          >
            {podpowiedzi.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-fg-muted">
                Brak pasującego obiektu — zapiszemy wpisany tekst.
              </li>
            ) : (
              podpowiedzi.map((obiekt, indeks) => (
                <li key={obiekt.id} role="none">
                  <button
                    type="button"
                    role="option"
                    id={`${listaId}-${obiekt.id}`}
                    aria-selected={indeks === aktywny}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => wybierz(obiekt)}
                    className={`w-full min-h-[44px] rounded-lg px-2.5 py-2 text-left transition-colors ${
                      indeks === aktywny ? 'bg-ok-pill-bg' : 'hover:bg-overlay-2'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-fg truncate">{obiekt.nazwa}</span>
                      {obiekt.czy_domowy && (
                        <span className="flex-shrink-0 rounded-full border border-ok-pill-line bg-ok-pill-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ok-strong">
                          Domowy
                        </span>
                      )}
                    </span>
                    {obiekt.adres && (
                      <span className="mt-0.5 block truncate text-[11px] text-fg-muted">
                        {obiekt.adres}
                      </span>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <div className="pb-2">
        {wybrany && (
          <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted">
            <span className="rounded-full border border-ok-pill-line bg-ok-pill-bg px-1.5 py-0.5 font-bold uppercase tracking-wide text-ok-strong">
              Z bazy
            </span>
            <span className="min-w-0 truncate">{wybrany.adres || 'bez adresu'}</span>
          </p>
        )}
        {linkZarzadzania && (
          <Link
            href={linkZarzadzania}
            className="mt-1 inline-flex items-center text-[11px] font-semibold text-ok hover:text-ok-strong transition-colors"
          >
            Zarządzaj obiektami →
          </Link>
        )}
      </div>
    </FormField>
  );
}
