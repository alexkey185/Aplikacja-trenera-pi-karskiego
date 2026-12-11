'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { zapiszJednaObecnosc, usunObecnosc, usunDeklaracjeRodzica } from './actions';
import {
  ostatniZapis,
  type RozstrzygniecieFrekwencji,
  type ZapisZrodla,
  type ZrodloFrekwencji,
} from '@/lib/deklaracje';
import { AutoOdswiez, INTERWAL_ODSWIEZANIA_MS } from '@/components/AutoOdswiez';
import { PasekFrekwencji } from './PasekFrekwencji';
import {
  ZawodnikRow,
  type DeklaracjaZawodnika,
  type MarkedStatusValue,
  type Zawodnik,
  type StatusValue,
} from './ZawodnikRow';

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
  /** Zgłoszenia rodziców — widoczne tylko wtedy, gdy są nowsze niż wpis trenera. */
  deklaracje?: Record<number, DeklaracjaZawodnika>;
}) {
  /**
   * Zgłoszenia zdjęte przez trenera w tej sesji — schowane od razu
   * (optymistycznie), bo nowe propsy przyjdą dopiero z odświeżeniem trasy.
   *
   * Wartością jest czas zapisu USUNIĘTEJ deklaracji (`zapisano`), a nie samo
   * „true”: tylko ten jeden wpis ma zniknąć. Gdy rodzic zgłosi obecność
   * jeszcze raz (nowy `zapisano`), wiersz pokaże jego nowe zgłoszenie bez
   * przeładowania strony — inaczej trener do końca sesji widziałby
   * „Nieodnotowano” mimo świeżej deklaracji w bazie.
   */
  const [usunieteDeklaracje, setUsunieteDeklaracje] = useState<Record<number, string>>({});

  const deklaracjaWiersza = useCallback(
    (id: number) => {
      const deklaracja = deklaracje?.[id];
      if (!deklaracja) return undefined;
      const usunieta = usunieteDeklaracje[id];
      if (usunieta !== undefined && usunieta === (deklaracja.zapisano ?? '')) return undefined;
      return deklaracja;
    },
    [deklaracje, usunieteDeklaracje],
  );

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
        rodzica: deklaracjaWiersza(z.id),
      });
    });
    return wynik;
  }, [zawodnicy, wpisyTrenera, deklaracjaWiersza]);

  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = baza[z.id]?.status ?? 'nieodnotowano';
    });
    return init;
  });

  /**
   * Kto zapisał widoczny status. Trzymamy to osobno od `statuses`, bo:
   *  • plakietka „od rodzica” pokazuje się tylko wtedy, gdy deklaracja jest
   *    NOWSZA niż wpis trenera (wcześniej wystarczyło, że trener nic nie
   *    zapisał — a kolejność zapisu nie miała znaczenia),
   *  • tapnięcie trenera od razu przestawia źródło na „trener”, więc
   *    plakietka znika bez czekania na odświeżenie.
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
      const deklaracja = deklaracjaWiersza(id);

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
    [statuses, zrodlo, deklaracjaWiersza, treningId],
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

  /**
   * Zdjęcie zgłoszenia RODZICA (przycisk „usuń” przy plakietce).
   *
   * Tap w status NIE kasuje deklaracji — rodzic mógł odpowiedzieć w dobrej
   * wierze, a jego zgłoszenie ma zostać w historii. Ale gdy jest pomyłką
   * („na zapas”, nie ten trening), trener musi mieć czym je zdjąć: bez tego
   * zgłoszenie wracało na wierzch po każdym cofnięciu własnego wpisu.
   *
   * Wpis trenera zostaje — kasujemy tylko deklarację. Wiersz pokazuje wtedy
   * status trenera, a bez wpisu wraca do „Nieodnotowano”.
   */
  const handleUsunDeklaracje = useCallback(
    async (id: number) => {
      const deklaracja = deklaracjaWiersza(id);
      if (!deklaracja) return;

      const prev = statuses[id];
      const prevZrodlo = zrodlo[id] ?? null;

      wToku.current.add(id);
      setUsunieteDeklaracje((s) => ({ ...s, [id]: deklaracja.zapisano ?? '' }));
      if (prevZrodlo === 'rodzic') {
        setStatuses((s) => ({ ...s, [id]: 'nieodnotowano' }));
        setZrodlo((s) => ({ ...s, [id]: null }));
      }

      try {
        await usunDeklaracjeRodzica(treningId, id);
        toast.success('Zgłoszenie rodzica usunięte', {
          description: 'Rodzic widzi teraz brak odpowiedzi i może zgłosić obecność jeszcze raz.',
        });
      } catch (err) {
        console.error('[handleUsunDeklaracje] error:', err);
        setUsunieteDeklaracje((s) => {
          const nastepne = { ...s };
          delete nastepne[id];
          return nastepne;
        });
        setStatuses((s) => ({ ...s, [id]: prev }));
        setZrodlo((s) => ({ ...s, [id]: prevZrodlo }));
        toast.error('Nie udało się usunąć zgłoszenia rodzica', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      } finally {
        wToku.current.delete(id);
      }
    },
    [statuses, zrodlo, deklaracjaWiersza, treningId],
  );

  const total = zawodnicy.length;
  const liczbaOdRodzica = useMemo(
    () => Object.values(zrodlo).filter((wartosc) => wartosc === 'rodzic').length,
    [zrodlo],
  );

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
        {zawodnicy.map((z, i) => {
          const deklaracja = deklaracjaWiersza(z.id);
          const zrodloWiersza = zrodlo[z.id] ?? null;
          return (
            <ZawodnikRow
              key={z.id}
              zawodnik={z}
              status={statuses[z.id]}
              deklaracja={deklaracja}
              // Status widoczny pochodzi z deklaracji rodzica tylko wtedy, gdy
              // to jego zapis jest ostatni. Gdy trener zapisał później, wiersz
              // jest jego — plakietka mówi wtedy „od trenera”, żeby nie zginęła
              // informacja, że rodzic w ogóle odpowiedział.
              odRodzica={zrodloWiersza === 'rodzic'}
              odTrenera={zrodloWiersza === 'trener' && Boolean(deklaracja)}
              onUsunDeklaracje={handleUsunDeklaracje}
              onChange={handleStatusChange}
              index={i}
            />
          );
        })}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-fg-faint pt-2">
        Każde tapnięcie zapisuje się automatycznie. Na liście widać zawsze ostatni zapis — Twój
        albo rodzica. Tapnięcie w zaznaczony przycisk cofa Twój wpis i wiersz wraca do
        „Nieodnotowano”.
        {liczbaOdRodzica > 0 && (
          <>
            {' '}
            Pozycje z plakietką „od rodzica” to nowsze zgłoszenia rodziców — tapnięcie zamienia je
            w Twój wpis na liście, a „usuń” przy plakietce kasuje samo zgłoszenie (Twój wpis
            zostaje).
          </>
        )}
        {' '}
        Lista odświeża się sama co {INTERWAL_ODSWIEZANIA_MS / 1000} s — zmiany rodzica widać bez
        przeładowania strony.
      </p>
    </div>
  );
}