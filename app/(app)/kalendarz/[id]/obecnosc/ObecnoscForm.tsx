'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { zapiszJednaObecnosc } from './actions';
import { TrendingUp } from 'lucide-react';
import { ZawodnikRow, type Zawodnik, type StatusValue } from './ZawodnikRow';

export function ObecnoscForm({
  treningId,
  zawodnicy,
  initialStatus,
  previousStatus = {},
}: {
  treningId: number;
  zawodnicy: Zawodnik[];
  initialStatus: Record<number, string>;
  previousStatus?: Record<number, string>;
}) {
  const [statuses, setStatuses] = useState<Record<number, StatusValue>>(() => {
    // Draft offline (jeśli użytkownik zamknął kartę w trakcie — wraca do stanu)
    if (typeof window !== 'undefined') {
      const draft = localStorage.getItem(`draft_obecnosc_${treningId}`);
      if (draft) {
        try {
          return JSON.parse(draft);
        } catch {
          // ignore corrupted draft
        }
      }
    }

    const init: Record<number, StatusValue> = {};
    zawodnicy.forEach((z) => {
      const obecny = initialStatus[z.id];
      if (obecny === 'obecny' || obecny === 'spozniony') {
        init[z.id] = 'obecny';
        return;
      }
      if (obecny === 'nieobecny' || obecny === 'usprawiedliwiony') {
        init[z.id] = 'nieobecny';
        return;
      }
      const poprzedni = previousStatus[z.id];
      if (poprzedni === 'nieobecny' || poprzedni === 'usprawiedliwiony') {
        init[z.id] = 'nieobecny';
        return;
      }
      init[z.id] = 'obecny';
    });
    return init;
  });

  // Draft — zapisuje stan lokalnie, żeby po odświeżeniu nie stracić zmian
  useEffect(() => {
    localStorage.setItem(`draft_obecnosc_${treningId}`, JSON.stringify(statuses));
  }, [statuses, treningId]);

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
    async (id: number, status: StatusValue) => {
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
  const procent = total > 0 ? Math.round((stats.obecny / total) * 100) : 0;

  return (
    <div className="space-y-3">
      {/* Pasek statystyk — sticky top, informuje o postępie */}
      <div className="bg-slate-900/90 backdrop-blur-md border border-white/20 rounded-2xl p-3 animate-fadeIn sticky top-4 z-10 shadow-2xl shadow-black/40">
        <div className="flex items-center gap-3">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-green-700 rounded-xl blur-md opacity-60" />
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 flex items-center justify-center shadow-lg">
              <TrendingUp className="w-5 h-5 text-white" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white drop-shadow leading-none">
                {stats.obecny}
              </span>
              <span className="text-white/60 text-sm">/ {total}</span>
              <span className="text-white/80 text-xs ml-auto font-semibold">
                {procent}%
              </span>
            </div>
            <div className="text-[10px] text-white/60 mt-0.5 flex items-center gap-2 flex-wrap">
              <span>obecnych</span>
              {stats.nieobecny > 0 && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="text-red-400/80 font-medium">
                    {stats.nieobecny} nieob.
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="mt-2 h-1.5 bg-slate-900/70 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              procent >= 80
                ? 'bg-gradient-to-r from-green-500 to-green-400'
                : procent >= 50
                ? 'bg-gradient-to-r from-yellow-500 to-yellow-400'
                : 'bg-gradient-to-r from-red-500 to-red-400'
            }`}
            style={{ width: `${procent}%` }}
          />
        </div>
      </div>

      {/* Lista — bez "Zapisz wszystko" na dole */}
      <ul className="space-y-1 md:space-y-1.5">
        {zawodnicy.map((z, i) => (
          <ZawodnikRow
            key={z.id}
            zawodnik={z}
            status={statuses[z.id]}
            onChange={handleStatusChange}
            index={i}
          />
        ))}
      </ul>

      {/* Delikatna informacja na dole — bez buttona */}
      <p className="text-center text-xs text-white/40 pt-2">
        Każde tapnięcie zapisuje się automatycznie.
      </p>
    </div>
  );
}