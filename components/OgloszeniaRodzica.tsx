'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Megaphone } from 'lucide-react';

import { ArkuszDolny } from '@/components/ArkuszDolny';
import {
  OGLOSZENIA_NA_KARCIE,
  aktywneOgloszenia,
  cialoOgloszenia,
  dataOgloszenia,
  liczbaNieprzeczytanych,
  opisWaznosci,
  tytulOgloszenia,
  type Ogloszenie,
} from '@/lib/ogloszenia';
import {
  oznaczOgloszeniePrzeczytane,
  usePrzeczytaneOgloszenia,
} from '@/lib/ogloszenia-przeczytane';

/**
 * Ogłoszenia kadry na panelu rodzica — dwa warianty tego samego zbioru:
 *
 *  - `karta` (desktop): kompaktowa karta w lewej kolumnie pod kartą dziecka.
 *    Mieści `OGLOSZENIA_NA_KARCIE` najnowsze wpisy (tytuł + ważność), a resztę
 *    chowa za „Wszystkie (N)” — panel rodzica ma zostać pulpitem, nie ścianą
 *    tekstu.
 *  - `pasek` (telefon): JEDEN wiersz nad najbliższymi wydarzeniami: ikona,
 *    tytuł, ważność i strzałka. Wcześniej na 360 px ogłoszenia zajmowały pół
 *    ekranu i spychały dzisiejsze zajęcia poza pierwszy widok.
 *
 * W obu wariantach kliknięcie otwiera arkusz z pełną listą (`ArkuszDolny`).
 * Otwarty arkusz oznacza wpisy jako przeczytane — znacznik żyje w
 * `localStorage` (`lib/ogloszenia-przeczytane.ts`), bo baza nie ma tabeli
 * odczytów ogłoszeń.
 *
 * Brak aktywnych ogłoszeń = brak czegokolwiek (żadnej pustej ramki).
 */
export type WariantOgloszenRodzica = 'karta' | 'pasek';

export function OgloszeniaRodzica({
  ogloszenia,
  pokazDruzyna = false,
  wariant = 'karta',
}: {
  ogloszenia: readonly Ogloszenie[];
  /** Rodzic z dziećmi w kilku drużynach musi wiedzieć, kogo dotyczy wpis. */
  pokazDruzyna?: boolean;
  wariant?: WariantOgloszenRodzica;
}) {
  const aktywne = aktywneOgloszenia(ogloszenia, ogloszenia.length);
  const przeczytane = usePrzeczytaneOgloszenia();
  const [otwarte, setOtwarte] = useState(false);

  // Lista identyfikatorów jako napis — stabilna zależność efektu (tablica
  // z `aktywneOgloszenia()` jest nowa przy każdym renderze).
  const kluczAktywnych = aktywne.map((ogloszenie) => ogloszenie.id).join(',');
  useEffect(() => {
    if (!otwarte) return;
    for (const id of kluczAktywnych.split(',')) {
      if (id) oznaczOgloszeniePrzeczytane(id);
    }
  }, [otwarte, kluczAktywnych]);

  if (aktywne.length === 0) return null;

  const nowe = liczbaNieprzeczytanych(aktywne, przeczytane);
  const najnowsze = aktywne[0];
  const waznoscNajnowszego = opisWaznosci(najnowsze.wygasaAt);
  const widoczne = aktywne.slice(0, OGLOSZENIA_NA_KARCIE);

  return (
    <>
      {wariant === 'pasek' ? (
        <button
          type="button"
          onClick={() => setOtwarte(true)}
          data-testid="ogloszenia-rodzica"
          className="mb-4 flex min-h-[44px] w-full touch-manipulation items-center gap-2 rounded-2xl border border-info/30 bg-info/10 px-3 py-2.5 text-left transition-colors active:bg-info/15"
        >
          <Megaphone className="h-4 w-4 flex-shrink-0 text-info" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">
            {tytulOgloszenia(najnowsze.tresc)}
          </span>
          {nowe > 0 && (
            <span
              className="flex-shrink-0 rounded-full bg-info/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-info"
              aria-label={`${nowe} nowe`}
            >
              {nowe}
            </span>
          )}
          {waznoscNajnowszego && (
            <span className="flex-shrink-0 whitespace-nowrap text-[11px] font-medium text-fg-muted">
              {waznoscNajnowszego}
            </span>
          )}
          <ChevronRight className="h-4 w-4 flex-shrink-0 text-fg-muted" aria-hidden />
        </button>
      ) : (
        <section data-testid="ogloszenia-rodzica" className="animate-fadeIn">
          <div className="mb-2 flex items-center gap-2">
            <Megaphone className="h-3.5 w-3.5 text-info" aria-hidden />
            <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
              Ogłoszenia
            </h2>
            {nowe > 0 && (
              <span className="ml-auto rounded-full bg-info/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-info">
                {nowe} nowe
              </span>
            )}
          </div>
          <ul className="space-y-1.5">
            {widoczne.map((ogloszenie) => {
              const waznosc = opisWaznosci(ogloszenie.wygasaAt);
              return (
                <li key={ogloszenie.id}>
                  <button
                    type="button"
                    onClick={() => setOtwarte(true)}
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-line bg-surface-1 px-3 py-2.5 text-left transition-colors hover:border-info/40 hover:bg-overlay-1"
                  >
                    <span
                      aria-hidden
                      className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${
                        przeczytane[ogloszenie.id] ? 'bg-fg-faint' : 'bg-info'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-fg">
                        {tytulOgloszenia(ogloszenie.tresc)}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-medium text-fg-muted">
                        <span>{dataOgloszenia(ogloszenie.createdAt)}</span>
                        {pokazDruzyna && ogloszenie.druzynaNazwa ? (
                          <span>· {ogloszenie.druzynaNazwa}</span>
                        ) : null}
                        {waznosc ? <span>· {waznosc}</span> : null}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 flex-shrink-0 text-fg-muted"
                      aria-hidden
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          {aktywne.length > OGLOSZENIA_NA_KARCIE && (
            <button
              type="button"
              onClick={() => setOtwarte(true)}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-info transition-colors hover:text-info-strong"
            >
              Wszystkie ({aktywne.length})
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </section>
      )}
      {otwarte && (
        <ArkuszDolny
          tytul="Ogłoszenia"
          opis={
            aktywne.length === 1
              ? '1 aktywne ogłoszenie'
              : `${aktywne.length} aktywnych ogłoszeń`
          }
          onZamknij={() => setOtwarte(false)}
          etykietaZamkniecia="Zamknij ogłoszenia"
        >
          <ul className="space-y-3">
            {aktywne.map((ogloszenie) => {
              const waznosc = opisWaznosci(ogloszenie.wygasaAt);
              const cialo = cialoOgloszenia(ogloszenie.tresc);
              return (
                <li
                  key={ogloszenie.id}
                  className={`rounded-2xl border px-3.5 py-3 ${
                    przeczytane[ogloszenie.id]
                      ? 'border-line bg-overlay-1'
                      : 'border-info/30 bg-info/10'
                  }`}
                >
                  <h3 className="break-words text-sm font-bold text-fg">
                    {tytulOgloszenia(ogloszenie.tresc)}
                  </h3>
                  {cialo && (
                    <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-fg-soft">
                      {cialo}
                    </p>
                  )}
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-fg-muted">
                    <span>{dataOgloszenia(ogloszenie.createdAt)}</span>
                    {pokazDruzyna && ogloszenie.druzynaNazwa ? (
                      <span>· {ogloszenie.druzynaNazwa}</span>
                    ) : null}
                    {waznosc ? <span>· {waznosc}</span> : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </ArkuszDolny>
      )}
    </>
  );
}
