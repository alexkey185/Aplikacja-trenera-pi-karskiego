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
  /** Zgłoszenia rodziców — tylko do plakietki przy nazwisku. */
  deklaracje?: Record<number, DeklaracjaZawodnika>;
}) {
  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      init[z.id] = naStatusObecnosci(initialStatus[z.id]) ?? 'nieodnotowano';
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
      if (prev === status) return;

      // 1) Natychmiast w UI
      setStatuses((s) => ({ ...s, [id]: status }));

      // 2) Zapis w tle (bez await w UI)
      try {
        await zapiszJednaObecnosc(treningId, id, status);
      } catch (err) {
        // 3) Cofnij jeśli padło
        console.error('[handleStatusChange] error:', err);
        setStatuses((s) => ({ ...s, [id]: prev }));
        toast.error('Nie udało się zapisać', {
          description: 'Sprawdź połączenie i spróbuj ponownie.',
        });
      }
    },
    [statuses, treningId],
  );

  const total = zawodnicy.length;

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
            onChange={handleStatusChange}
            index={i}
          />
        ))}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-fg-faint pt-2">
        Każde tapnięcie zapisuje się automatycznie.
      </p>
    </div>
  );
}