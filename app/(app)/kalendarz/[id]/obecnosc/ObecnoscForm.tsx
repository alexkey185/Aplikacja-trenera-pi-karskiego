'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { zapiszJednaObecnosc, usunObecnosc } from './actions';
import {
  ostatniZapis,
  type RozstrzygniecieFrekwencji,
  type StatusDeklaracji,
  type ZapisZrodla,
  type ZrodloFrekwencji,
} from '@/lib/deklaracje';
import { AutoOdswiez, INTERWAL_ODSWIEZANIA_MS } from '@/components/AutoOdswiez';
import { PasekFrekwencji } from './PasekFrekwencji';
import {
  ZawodnikRow,
  type MarkedStatusValue,
  type Zawodnik,
  type StatusValue,
} from './ZawodnikRow';

/** Zgłoszenie rodzica dla jednego zawodnika i jednego wydarzenia. */
export type DeklaracjaZawodnika = {
  status: StatusDeklaracji;
  /** Wartość z `POWODY_NIEOBECNOSCI` (np. `choroba`); `null` przy „obecny”. */
  powod: string | null;
  /** ISO ostatniego zapisu rodzica — rozstrzyga z wpisem trenera, kto jest nowszy. */
  zapisano?: string | null;
};

export function ObecnoscForm({
  treningId,
  zawodnicy,
  wpisyTrenera,
  deklaracje,
}: {
  treningId: number;
  zawodnicy: Zawodnik[];
  /** Wpisy trenera z czasem ostatniego zapisu (`obecnosc.updated_at`). */
  wpisyTrenera?: Record<number, ZapisZrodla>;
  /**
   * Zgłoszenia rodziców — wchodzą jako status, dopóki trener nie zapisze
   * później. `powod` z deklaracji trafia do wiersza jako dopisek przy
   * nieobecności (`Nieobecny · Choroba`), bo trener musi wiedzieć, dlaczego
   * dziecka nie ma.
   */
  deklaracje?: Record<number, DeklaracjaZawodnika>;
}) {
  /**
   * Widoczny status wiersza wg danych z serwera — status z OSTATNIEGO zapisu,
   * obojętnie, czy zapisał go trener, czy rodzic (`ostatniZapis`).
   *
   * To jest punkt wejścia synchronizacji w obie strony: gdy rodzic zgłosi
   * obecność (albo trener odhaczy na innym telefonie), trasa zostaje
   * unieważniona, a ten sam formularz dostaje nowe propsy — `sygnatura`
   * niżej zauważa różnicę i podmienia stan wierszy bez przeładowania strony.
   */
  const baza = useMemo(() => {
    const wynik: Record<number, RozstrzygniecieFrekwencji | null> = {};
    zawodnicy.forEach((z) => {
      wynik[z.id] = ostatniZapis({
        trenera: wpisyTrenera?.[z.id],
        rodzica: deklaracje?.[z.id],
      });
    });
    return wynik;
  }, [zawodnicy, wpisyTrenera, deklaracje]);

  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = baza[z.id]?.status ?? 'nieodnotowano';
    });
    return init;
  });

  /**
   * Kto zapisał widoczny status (`'trener'` albo `'rodzic'`). Nie pokazujemy
   * tego w wierszu — lista ma być prosta: nazwisko, status i dwa przyciski.
   * Źródło jest jednak potrzebne w dwóch miejscach:
   *  • tap w TEN SAM status, który zapisał trener, cofa jego wpis; tap w status,
   *    który przyszedł od rodzica, zapisuje nowszy wpis trenera,
   *  • trafia do `sygnatura` niżej, więc odświeżenie danych z serwera przelicza
   *    wiersze także wtedy, gdy zmieniło się tylko to, kto ostatnio zapisał.
   */
  const [zrodlo, setZrodlo] = useState<Record<number, ZrodloFrekwencji | null>>(() => {
    const init: Record<number, ZrodloFrekwencji | null> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = baza[z.id]?.zrodlo ?? null;
    });
    return init;
  });

  /**
   * Wiersze, w których trwa zapis. Ich stanu NIE nadpisujemy danymi z serwera:
   * odpowiedź na tapnięcie może dotrzeć z RSC zanim akcja zapisze w bazie,
   * a wtedy wiersz mrugnąłby z powrotem do starej wartości.
   */
  const wToku = useRef<Set<number>>(new Set());

  /**
   * Sygnatura danych z serwera: id + status + źródło + czas zapisu każdego
   * wiersza. Zmiana choćby jednego pola oznacza, że ktoś (rodzic albo drugi
   * trener) zapisał obecność — wtedy przeliczamy stan listy.
   */
  const sygnatura = useMemo(
    () =>
      zawodnicy
        .map((z) => {
          const wpis = baza[z.id];
          return wpis
            ? `${z.id}:${wpis.status}:${wpis.zrodlo}:${wpis.zapisano ?? ''}`
            : `${z.id}:-`;
        })
        .join('|'),
    [zawodnicy, baza],
  );

  const ostatniaSygnatura = useRef<string | null>(null);

  useEffect(() => {
    // Pierwszy przebieg to jeszcze te same dane, z których powstał stan.
    if (ostatniaSygnatura.current === null) {
      ostatniaSygnatura.current = sygnatura;
      return;
    }
    if (ostatniaSygnatura.current === sygnatura) return;
    ostatniaSygnatura.current = sygnatura;

    setStatuses((poprzednie) => {
      const nastepne = { ...poprzednie };
      zawodnicy.forEach((z) => {
        if (wToku.current.has(z.id)) return;
        nastepne[z.id] = baza[z.id]?.status ?? 'nieodnotowano';
      });
      return nastepne;
    });
    setZrodlo((poprzednie) => {
      const nastepne = { ...poprzednie };
      zawodnicy.forEach((z) => {
        if (wToku.current.has(z.id)) return;
        nastepne[z.id] = baza[z.id]?.zrodlo ?? null;
      });
      return nastepne;
    });
  }, [sygnatura, baza, zawodnicy]);

  const stats = useMemo(() => {
    const s = { obecny: 0, nieobecny: 0 };
    Object.values(statuses).forEach((v) => {
      if (v === 'obecny') s.obecny += 1;
      else if (v === 'nieobecny') s.nieobecny += 1;
    });
    return s;
  }, [statuses]);

  /**
   * Cofnięcie wpisu trenera = tap w ZAZNACZONY przycisk.
   *
   * Wcześniej drugie tapnięcie nic nie robiło (wcześnie wychodziliśmy z
   * `handleStatusChange`), więc pomyłki nie dało się naprawić bez kasowania
   * wiersza w bazie. Teraz wracamy do stanu, który pokazałby ekran po
   * odświeżeniu: jeśli rodzic ma nowszą deklarację, wiersz pokazuje jego
   * zgłoszenie, a bez zgłoszenia — „Nieodnotowano”.
   */
  const handleOdznacz = useCallback(
    async (id: number) => {
      const prev = statuses[id];
      const prevZrodlo = zrodlo[id] ?? null;
      const deklaracja = deklaracje?.[id];

      wToku.current.add(id);
      setStatuses((s) => ({ ...s, [id]: deklaracja ? deklaracja.status : 'nieodnotowano' }));
      setZrodlo((s) => ({ ...s, [id]: deklaracja ? 'rodzic' : null }));

      try {
        await usunObecnosc(treningId, id);
      } catch (err) {
        console.error('[handleOdznacz] error:', err);
        setStatuses((s) => ({ ...s, [id]: prev }));
        setZrodlo((s) => ({ ...s, [id]: prevZrodlo }));
        toast.error('Nie udało się cofnąć wpisu', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      } finally {
        wToku.current.delete(id);
      }
    },
    [statuses, zrodlo, deklaracje, treningId],
  );

  /**
   * Tap = natychmiastowa zmiana w UI + zapis w tle.
   * Jeśli zapis padnie — cofamy zmianę i pokazujemy toast.
   */
  const handleStatusChange = useCallback(
    async (id: number, status: MarkedStatusValue) => {
      const prev = statuses[id];
      const prevZrodlo = zrodlo[id] ?? null;

      // Ten sam status zapisany wcześniej przez trenera = odhaczenie wpisu.
      // Gdy widoczny status pochodzi z deklaracji rodzica, tapnięcie w ten sam
      // status MA sens: trener potwierdza zgłoszenie, więc musi ono trafić do
      // tabeli `obecnosc` jako jego własny, nowszy zapis.
      if (prev === status && prevZrodlo === 'trener') {
        await handleOdznacz(id);
        return;
      }

      // 1) Natychmiast w UI (plus przejęcie wiersza na własny wpis).
      wToku.current.add(id);
      setStatuses((s) => ({ ...s, [id]: status }));
      setZrodlo((s) => ({ ...s, [id]: 'trener' }));

      // 2) Zapis w tle (bez await w UI)
      try {
        await zapiszJednaObecnosc(treningId, id, status);
      } catch (err) {
        // 3) Cofnij jeśli padło
        console.error('[handleStatusChange] error:', err);
        setStatuses((s) => ({ ...s, [id]: prev }));
        setZrodlo((s) => ({ ...s, [id]: prevZrodlo }));
        toast.error('Nie udało się zapisać', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      } finally {
        wToku.current.delete(id);
      }
    },
    [statuses, zrodlo, treningId, handleOdznacz],
  );

  const total = zawodnicy.length;

  return (
    <div className="space-y-3">
      {/* Pasek statystyk — sticky top, informuje o postępie */}
      <div className="bg-surface-1/90 backdrop-blur-md border border-line-strong rounded-2xl p-3 animate-fadeIn sticky top-4 z-10 shadow-2xl shadow-black/40">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <PasekFrekwencji obecny={stats.obecny} nieobecny={stats.nieobecny} total={total} />
          </div>
          {/* Odświeżanie: automat co 20 s (rodzic zgłasza z drugiego telefonu)
              plus ręczny przycisk dla kogoś, kto chce mieć pewność teraz. */}
          <AutoOdswiez wariant="kompaktowy" className="flex-shrink-0" />
        </div>
      </div>

      {/* Lista — bez "Zapisz wszystko" na dole */}
      <ul className="space-y-1 md:space-y-1.5">
        {zawodnicy.map((z, i) => (
          <ZawodnikRow
            key={z.id}
            zawodnik={z}
            status={statuses[z.id]}
            // Powód bierzemy wprost z deklaracji rodzica (nie ze stanu wiersza):
            // to informacja, a nie status, więc nie bierze udziału w zapisie.
            powod={deklaracje?.[z.id]?.powod ?? null}
            onChange={handleStatusChange}
            index={i}
          />
        ))}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-fg-faint pt-2">
        Każde tapnięcie zapisuje się automatycznie. Widać zawsze ostatni zapis — Twój albo
        rodzica; tapnięcie w zaznaczony przycisk cofa Twój wpis i wiersz wraca do deklaracji
        rodzica albo do „Nieodnotowano”. Lista odświeża się sama co {INTERWAL_ODSWIEZANIA_MS / 1000}{' '}
        s — zmiany rodzica widać bez przeładowania strony.
      </p>
    </div>
  );
}