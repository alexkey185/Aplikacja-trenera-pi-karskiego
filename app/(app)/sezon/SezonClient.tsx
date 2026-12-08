'use client';

import { useState } from 'react';
import { Check, X, Edit2, Trophy, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { zapiszWynikMeczu } from './actions';
import { opisPary, paraMeczu } from '@/lib/sezon-para';

export type MeczSezon = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  is_home: boolean | null;
  wynik_gospodarzy: number | null;
  wynik_gosci: number | null;
};

const formatDzien = (iso: string) => {
  const date = new Date(iso + 'T00:00:00');
  // Zwraca np. "Sob, 14 Lis"
  const formatted = date.toLocaleDateString('pl-PL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};

/**
 * Lista meczów sezonu.
 *
 * `nazwaDruzyny` to nazwa aktywnej drużyny — bez niej wiersz pokazywał tylko
 * przeciwnika i nie było wiadomo, kto jest gospodarzem. Pełną parę („gospodarz
 * vs gość”) składa `paraMeczu`.
 */
export function SezonClient({
  mecze,
  nazwaDruzyny,
}: {
  mecze: MeczSezon[];
  nazwaDruzyny: string | null;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [gospInput, setGospInput] = useState<string>('');
  const [goscInput, setGoscInput] = useState<string>('');
  const [isPending, setIsPending] = useState(false);

  // Grupowanie po miesiącach
  const grouped = mecze.reduce((acc, mecz) => {
    const dateObj = new Date(mecz.data + 'T00:00:00');
    const monthYear = dateObj.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    const key = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
    
    if (!acc[key]) acc[key] = [];
    acc[key].push(mecz);
    return acc;
  }, {} as Record<string, MeczSezon[]>);

  const startEdit = (mecz: MeczSezon) => {
    setEditingId(mecz.id);
    setGospInput(mecz.wynik_gospodarzy !== null ? String(mecz.wynik_gospodarzy) : '');
    setGoscInput(mecz.wynik_gosci !== null ? String(mecz.wynik_gosci) : '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setGospInput('');
    setGoscInput('');
  };

  const handleSave = async (id: number) => {
    setIsPending(true);
    const gosp = gospInput === '' ? null : parseInt(gospInput, 10);
    const gosc = goscInput === '' ? null : parseInt(goscInput, 10);
    
    const res = await zapiszWynikMeczu(id, gosp, gosc);
    
    setIsPending(false);
    
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success('Wynik zaktualizowany');
      setEditingId(null);
    }
  };

  if (Object.keys(grouped).length === 0) {
    return (
      <div className="bg-surface-1/80 border border-line rounded-3xl p-12 text-center shadow-xl shadow-black/40">
        <div className="w-16 h-16 rounded-3xl bg-surface-2/70 border border-line flex items-center justify-center mx-auto mb-4">
          <Trophy className="w-8 h-8 text-fg-muted" strokeWidth={1.5} />
        </div>
        <h3 className="font-bold text-lg mb-2 text-fg drop-shadow">Brak meczów w sezonie</h3>
        <p className="text-sm text-fg-soft">Dodaj mecz lub sparing w kalendarzu, aby pojawił się tutaj.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-fadeIn pb-10">
      {Object.entries(grouped).map(([miesiac, lista]) => (
        <div key={miesiac}>
          <div className="text-xs font-bold text-fg-faint uppercase tracking-widest mb-3 pl-1">
            {miesiac}
          </div>
          <div className="space-y-2">
            {lista.map((mecz) => {
              const isEditing = editingId === mecz.id;
              const isDom = mecz.is_home ?? true;
              // Para liczona raz na wiersz: kolejność stron zależy od tego, czy
              // gramy u siebie, czy na wyjeździe.
              const para = paraMeczu({
                naszaNazwa: nazwaDruzyny,
                przeciwnik: mecz.przeciwnik,
                isHome: isDom,
              });
              
              // Kolorystyka przycisku z wynikiem
              let scoreBtnClass = 'bg-overlay-1 text-fg-muted border-line hover:border-line-strong';
              if (mecz.wynik_gospodarzy !== null && mecz.wynik_gosci !== null) {
                if (mecz.wynik_gospodarzy > mecz.wynik_gosci) scoreBtnClass = 'bg-green-500/15 text-ok border-green-500/30 hover:bg-green-500/25';
                else if (mecz.wynik_gospodarzy < mecz.wynik_gosci) scoreBtnClass = 'bg-red-500/15 text-danger border-red-500/30 hover:bg-red-500/25';
                else scoreBtnClass = 'bg-yellow-500/15 text-warn border-yellow-500/30 hover:bg-yellow-500/25';
              }

              return (
                <div 
                  key={mecz.id} 
                  className="flex items-center justify-between gap-3 p-3 md:p-4 rounded-xl bg-surface-1/60 border border-line-soft hover:border-line transition-all text-sm overflow-hidden"
                >
                  {/* LEWA STRONA: Info */}
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] md:text-xs text-fg-muted font-medium">
                      <span>{formatDzien(mecz.data)}</span>
                      <span>•</span>
                      <span>{mecz.godzina}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        {mecz.typ === 'mecz' ? <Trophy className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                        <span className="capitalize">{mecz.typ}</span>
                      </span>
                    </div>
                    
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`text-[11px] font-black w-4 h-4 rounded-md flex items-center justify-center flex-shrink-0 ${isDom ? 'bg-green-500/20 text-ok' : 'bg-orange-500/20 text-warn'}`}
                        title={isDom ? 'Mecz u siebie' : 'Mecz na wyjeździe'}
                      >
                        {isDom ? 'D' : 'W'}
                      </span>
                      {/* Gospodarz zawsze pierwszy — tak samo jak w Wyniku
                          (wynik_gospodarzy : wynik_gosci). */}
                      <span
                        className="flex min-w-0 items-center gap-1.5 text-sm md:text-base"
                        aria-label={opisPary(para)}
                      >
                        <span className="truncate font-semibold text-fg">{para.gospodarz}</span>
                        <span className="flex-shrink-0 text-[10px] font-medium uppercase tracking-wider text-fg-faint">
                          vs
                        </span>
                        <span className="truncate font-semibold text-fg">{para.gosc}</span>
                      </span>
                    </div>
                  </div>

                  {/* PRAWA STRONA: Wynik / Edycja */}
                  <div className="flex-shrink-0 flex items-center justify-end min-w-[100px]">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 bg-surface-0 p-1 rounded-xl border border-line">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Wynik gospodarzy (${para.gospodarz})`}
                          title={`Wynik gospodarzy: ${para.gospodarz}`}
                          value={gospInput}
                          onChange={(e) => setGospInput(e.target.value)}
                          className="w-8 h-8 md:w-9 md:h-9 bg-transparent text-center text-fg font-bold outline-none focus:bg-overlay-1 rounded-lg"
                          placeholder="-"
                          autoFocus
                        />
                        <span className="text-fg-faint font-bold">:</span>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Wynik gości (${para.gosc})`}
                          title={`Wynik gości: ${para.gosc}`}
                          value={goscInput}
                          onChange={(e) => setGoscInput(e.target.value)}
                          className="w-8 h-8 md:w-9 md:h-9 bg-transparent text-center text-fg font-bold outline-none focus:bg-overlay-1 rounded-lg"
                          placeholder="-"
                        />
                        <div className="flex gap-1 ml-1 pl-2 border-l border-line">
                          <button
                            onClick={() => handleSave(mecz.id)}
                            disabled={isPending}
                            aria-label="Zapisz wynik"
                            title="Zapisz wynik"
                            className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-green-500/20 hover:bg-green-500/40 text-ok flex items-center justify-center transition-colors disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={cancelEdit}
                            disabled={isPending}
                            aria-label="Anuluj edycję wyniku"
                            title="Anuluj edycję wyniku"
                            className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-danger flex items-center justify-center transition-colors disabled:opacity-50"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEdit(mecz)}
                        className={`group flex items-center justify-center gap-1.5 px-3 py-1.5 md:py-2 rounded-xl border font-bold text-sm md:text-base transition-all ${scoreBtnClass}`}
                        title="Kliknij, aby edytować wynik"
                      >
                        {mecz.wynik_gospodarzy !== null && mecz.wynik_gosci !== null ? (
                          <span>{mecz.wynik_gospodarzy} : {mecz.wynik_gosci}</span>
                        ) : (
                          <span className="opacity-70 text-xs">Wpisz wynik</span>
                        )}
                        <Edit2 className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}