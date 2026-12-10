'use client';

import { useState, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import { zapiszJednaObecnosc } from './actions';
import { naStatusObecnosci } from '@/lib/statusy-obecnosci';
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
  initialStatus,
  deklaracje,
}: {
  treningId: number;
  zawodnicy: Zawodnik[];
  initialStatus: Record<number, string>;
  /** Zgłoszenia rodziców — wchodzą na listę jako status i plakietka „od rodzica”. */
  deklaracje?: Record<number, DeklaracjaZawodnika>;
}) {
  /**
   * Wiersze, które pokazują status z deklaracji rodzica (trener jeszcze go
   * nie dotknął). Trzymamy to osobno od `statuses`, bo po tapnięciu trenera
   * plakietka „od rodzica” musi zniknąć — od tego momentu na liście jest
   * wpis trenera (`obecnosc`), a nie zgłoszenie.
   */
  const [odRodzica, setOdRodzica] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    zawodnicy.forEach((z) => {
      const zTrenera = naStatusObecnosci(initialStatus[z.id]);
      init[z.id] = !zTrenera && Boolean(deklaracje?.[z.id]?.status);
    });
    return init;
  });

  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      // Deklaracja rodzica wchodzi na listę trenera od razu — rodzic już
      // odpowiedział, więc trener nie musi odhaczać tego drugi raz.
      // Kolejność jest istotna: wpis trenera (`obecnosc`) rozstrzyga,
      // dopiero potem liczy się deklaracja, na końcu „nieodnotowano”.
      init[z.id] =
        naStatusObecnosci(initialStatus[z.id]) ??
        deklaracje?.[z.id]?.status ??
        'nieodnotowano';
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
      const prevOdRodzica = Boolean(odRodzica[id]);

      // Ten sam status i brak zgłoszenia rodzica = nie ma czego zapisywać.
      // Gdy plakietka „od rodzica” jest, tapnięcie w ten sam status MA sens:
      // trener potwierdza zgłoszenie, więc musi ono trafić do tabeli
      // `obecnosc` (inaczej plakietka wracałaby po odświeżeniu).
      if (prev === status && !prevOdRodzica) return;

      // 1) Natychmiast w UI (plus zdjęcie plakietki „od rodzica” — trener
      //    właśnie potwierdził status, więc wpis jest już jego).
      setStatuses((s) => ({ ...s, [id]: status }));
      setOdRodzica((s) => ({ ...s, [id]: false }));

      // 2) Zapis w tle (bez await w UI)
      try {
        await zapiszJednaObecnosc(treningId, id, status);
      } catch (err) {
        // 3) Cofnij jeśli padło
        console.error('[handleStatusChange] error:', err);
        setStatuses((s) => ({ ...s, [id]: prev }));
        setOdRodzica((s) => ({ ...s, [id]: prevOdRodzica }));
        toast.error('Nie udało się zapisać', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      }
    },
    [statuses, odRodzica, treningId],
  );

  const total = zawodnicy.length;
  const liczbaOdRodzica = useMemo(
    () => Object.values(odRodzica).filter(Boolean).length,
    [odRodzica],
  );

  return (
    <div className="space-y-3">
      {/* Pasek statystyk — sticky top, informuje o postępie */}
      <div className="bg-surface-1/90 backdrop-blur-md border border-line-strong rounded-2xl p-3 animate-fadeIn sticky top-4 z-10 shadow-2xl shadow-black/40">
        <PasekFrekwencji obecny={stats.obecny} nieobecny={stats.nieobecny} total={total} />
      </div>

      {/* Lista — bez "Zapisz wszystko" na dole */}
      <ul className="space-y-1 md:space-y-1.5">
        {zawodnicy.map((z, i) => (
          <ZawodnikRow
            key={z.id}
            zawodnik={z}
            status={statuses[z.id]}
            deklaracja={deklaracje?.[z.id]}
            odRodzica={Boolean(odRodzica[z.id])}
            onChange={handleStatusChange}
            index={i}
          />
        ))}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-fg-faint pt-2">
        Każde tapnięcie zapisuje się automatycznie.
        {liczbaOdRodzica > 0 && (
          <>
            {' '}
            Pozycje z plakietką „od rodzica” to zgłoszenia rodziców — tapnięcie zamienia je
            w Twój wpis na liście.
          </>
        )}
      </p>
    </div>
  );
}