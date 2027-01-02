'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { CloudUpload, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import {
  czyBladSieci,
  dodajOperacje,
  pobierzLiczbeOperacji,
  subskrybujKolejke,
  wyslijKolejke,
} from '@/lib/offline-obecnosc';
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

/**
 * Subskrypcja stanu sieci dla `useSyncExternalStore` — ten sam wzorzec co
 * `lib/use-mounted.ts` i `lib/ogloszenia-przeczytane.ts`.
 *
 * Wcześniej `offline` był stanem ustawianym w `useEffect` (`setOffline(
 * navigator.onLine === false)`), co łamało regułę
 * `react-hooks/set-state-in-effect`. `navigator.onLine` jest zewnętrznym
 * magazynem, więc czytamy go migawką: pierwszy render hydratacji dostaje
 * „online” (serwer nie zna stanu sieci), a po hydratacji React sam porównuje
 * migawkę klienta i przełącza baner — także przy zmianie `online`/`offline`.
 */
function subskrybujSieci(powiadom: () => void) {
  window.addEventListener('online', powiadom);
  window.addEventListener('offline', powiadom);
  return () => {
    window.removeEventListener('online', powiadom);
    window.removeEventListener('offline', powiadom);
  };
}

/** Migawka dla klienta: `true`, gdy przeglądarka zgłasza brak internetu. */
function czyOffline(): boolean {
  return navigator.onLine === false;
}

/** Migawka dla serwera i pierwszego renderu hydratacji. */
function czyOfflineSerwer(): boolean {
  return false;
}

/** Migawka dla serwera i pierwszego renderu hydratacji: kolejka jest pusta. */
function zeroKolejki(): number {
  return 0;
}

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
   * Operacje czekające na internet — tylko obecność, patrz `offline-obecnosc`.
   * Licznik jest migawką `localStorage` (`useSyncExternalStore`), a nie stanem
   * ustawianym w `useEffect`: `subskrybujKolejke` powiadamia o każdym zapisie
   * i wysyłce, więc ręczne `odswiezKolejke()` zniknęło razem z `setState`
   * w efekcie montażu.
   */
  const kolejka = useSyncExternalStore(
    subskrybujKolejke,
    pobierzLiczbeOperacji,
    zeroKolejki,
  );
  // Brak internetu czytamy z `navigator.onLine` przez `useSyncExternalStore`
  // (patrz `subskrybujSieci`) — bez `setState` w efekcie.
  const offline = useSyncExternalStore(subskrybujSieci, czyOffline, czyOfflineSerwer);
  const wysylkaRef = useRef(false);

  /**
   * Wysyła to, co zostało zapisane na urządzeniu. Zatrzymuje się na pierwszym
   * braku sieci; błędy merytoryczne są zdejmowane z kolejki w helperze, żeby
   * jedno złe tapnięcie nie blokowało reszty na zawsze.
   */
  const wyslijZalegle = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (wysylkaRef.current) return;
    wysylkaRef.current = true;

    try {
      const wynik = await wyslijKolejke(async (operacja) => {
        if (operacja.status === null) {
          await usunObecnosc(operacja.treningId, operacja.zawodnikId);
        } else {
          await zapiszJednaObecnosc(
            operacja.treningId,
            operacja.zawodnikId,
            operacja.status,
          );
        }
      });

      if (wynik.wyslane > 0) {
        toast.success(
          wynik.wyslane === 1
            ? 'Wysłano zapis z trybu offline'
            : `Wysłano ${wynik.wyslane} zapisy z trybu offline`,
        );
      }
      if (wynik.odrzucone > 0) {
        toast.error('Część zapisów offline została odrzucona', {
          description: 'Sprawdź listę obecności i popraw wiersze oznaczone błędem.',
        });
      }
    } finally {
      wysylkaRef.current = false;
    }
  }, []);

  useEffect(() => {
    void wyslijZalegle();

    // Kolejkę liczy subskrypcja `subskrybujKolejke`, a flagę `offline` —
    // `subskrybujSieci`. Efekt zostaje więc wyłącznie od wysłania zaległych
    // wpisów: raz na montażu, potem po powrocie internetu.
    const naOnline = () => {
      void wyslijZalegle();
    };

    window.addEventListener('online', naOnline);
    return () => {
      window.removeEventListener('online', naOnline);
    };
  }, [wyslijZalegle]);

  const zapiszLokalnie = useCallback(
    (zawodnikId: number, status: MarkedStatusValue | null) => {
      // `dodajOperacje` zapisuje do `localStorage` i powiadamia subskrypcję
      // kolejki — licznik „ile czeka” przelicza się sam.
      dodajOperacje({ treningId, zawodnikId, status });
      toast.info('Zapisano na urządzeniu', {
        description: 'Wyślemy ten wpis automatycznie, gdy wróci internet.',
      });
    },
    [treningId],
  );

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

      if (navigator.onLine === false) {
        zapiszLokalnie(id, null);
        wToku.current.delete(id);
        return;
      }

      try {
        await usunObecnosc(treningId, id);
      } catch (err) {
        console.error('[handleOdznacz] error:', err);
        if (czyBladSieci(err)) {
          // UI zostaje w nowym stanie — kolejka dowiezie cofnięcie później.
          zapiszLokalnie(id, null);
        } else {
          setStatuses((s) => ({ ...s, [id]: prev }));
          setZrodlo((s) => ({ ...s, [id]: prevZrodlo }));
          toast.error('Nie udało się cofnąć wpisu', {
            description: 'Sprawdź połączenie i spróbuj ponownie.',
          });
        }
      } finally {
        wToku.current.delete(id);
      }
    },
    [statuses, zrodlo, deklaracje, treningId, zapiszLokalnie],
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

      if (navigator.onLine === false) {
        zapiszLokalnie(id, status);
        wToku.current.delete(id);
        return;
      }

      // 2) Zapis w tle (bez await w UI)
      try {
        await zapiszJednaObecnosc(treningId, id, status);
      } catch (err) {
        // 3) Cofnij tylko przy błędzie merytorycznym. Brak sieci zostaje
        //    w nowym stanie i czeka w kolejce — inaczej praca na boisku
        //    znikałaby dokładnie w momencie, gdy jest najbardziej potrzebna.
        console.error('[handleStatusChange] error:', err);
        if (czyBladSieci(err)) {
          zapiszLokalnie(id, status);
        } else {
          setStatuses((s) => ({ ...s, [id]: prev }));
          setZrodlo((s) => ({ ...s, [id]: prevZrodlo }));
          toast.error('Nie udało się zapisać', {
            description: 'Sprawdź połączenie i spróbuj ponownie.',
          });
        }
      } finally {
        wToku.current.delete(id);
      }
    },
    [statuses, zrodlo, treningId, handleOdznacz, zapiszLokalnie],
  );

  const total = zawodnicy.length;

  return (
    <div className="space-y-3">
      {(offline || kolejka > 0) && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2.5 text-warn-soft"
        >
          {offline ? (
            <WifiOff className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          ) : (
            <CloudUpload className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 text-xs leading-relaxed">
            <p className="font-semibold">
              {offline
                ? 'Brak internetu — zapisujemy na urządzeniu.'
                : 'Wysyłanie zapisów z trybu offline…'}
            </p>
            <p className="text-warn-soft/80">
              {kolejka > 0
                ? `${kolejka} ${kolejka === 1 ? 'wpis czeka' : 'wpisy czekają'} na połączenie. `
                : ''}
              Po powrocie sieci wyślemy je automatycznie.
            </p>
          </div>
        </div>
      )}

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