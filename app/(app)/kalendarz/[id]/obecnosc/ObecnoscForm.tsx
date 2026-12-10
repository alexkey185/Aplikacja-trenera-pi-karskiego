'use client';

import { useState, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import { zapiszJednaObecnosc } from './actions';
import {
  ostatniZapis,
  type RozstrzygniecieFrekwencji,
  type ZapisZrodla,
  type ZrodloFrekwencji,
} from '@/lib/deklaracje';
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
   * Widoczny status wiersza to status z OSTATNIEGO zapisu — obojętnie, czy
   * zapisał go trener, czy rodzic. Wyliczamy to raz, przy pierwszym
   * renderze: dalej źródłem prawdy są `statuses` i `zrodlo`, zmieniane
   * optymistycznie po tapnięciu.
   */
  const [rozstrzygniecia] = useState<Record<number, RozstrzygniecieFrekwencji | null>>(() => {
    const init: Record<number, RozstrzygniecieFrekwencji | null> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = ostatniZapis({ trenera: wpisyTrenera?.[z.id], rodzica: deklaracje?.[z.id] });
    });
    return init;
  });

  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = rozstrzygniecia[z.id]?.status ?? 'nieodnotowano';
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
      init[z.id] = rozstrzygniecia[z.id]?.zrodlo ?? null;
    });
    return init;
  });

  const stats = useMemo(() => {
    const s = { obecny: 0, nieobecny: 0 };
    Object.values(statuses).forEach((v) => {
      if (v === 'obecny') s.obecny += 1;
      else if (v === 'nieobecny') s.nieobecny += 1;
    });
    return s;
  }, [statuses]);

  /**
   * Tap = natychmiastowa zmiana w UI + zapis w tle.
   * Jeśli zapis padnie — cofamy zmianę i pokazujemy toast.
   */
  const handleStatusChange = useCallback(
    async (id: number, status: MarkedStatusValue) => {
      const prev = statuses[id];
      const prevZrodlo = zrodlo[id] ?? null;

      // Ten sam status zapisany wcześniej przez trenera = nie ma czego zapisywać.
      // Gdy widoczny status pochodzi z deklaracji rodzica, tapnięcie w ten sam
      // status MA sens: trener potwierdza zgłoszenie, więc musi ono trafić do
      // tabeli `obecnosc` jako jego własny, nowszy zapis.
      if (prev === status && prevZrodlo === 'trener') return;

      // 1) Natychmiast w UI (plus przejęcie wiersza na własny wpis).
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
      }
    },
    [statuses, zrodlo, treningId],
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
        <PasekFrekwencji obecny={stats.obecny} nieobecny={stats.nieobecny} total={total} />
      </div>

      {/* Lista — bez "Zapisz wszystko" na dole */}
      <ul className="space-y-1 md:space-y-1.5">
        {zawodnicy.map((z, i) => {
          const deklaracja = deklaracje?.[z.id];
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
              onChange={handleStatusChange}
              index={i}
            />
          );
        })}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-fg-faint pt-2">
        Każde tapnięcie zapisuje się automatycznie. Na liście widać zawsze ostatni zapis — Twój
        albo rodzica.
        {liczbaOdRodzica > 0 && (
          <>
            {' '}
            Pozycje z plakietką „od rodzica” to nowsze zgłoszenia rodziców — tapnięcie zamienia je
            w Twój wpis na liście.
          </>
        )}
      </p>
    </div>
  );
}