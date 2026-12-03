'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TreningZFrekwencja } from './KalendarzClient';

export function PanelMiesiaca({
  eventMap,
  selectedDate,
  onSelectDate,
}: {
  eventMap: Record<string, TreningZFrekwencja[]>;
  selectedDate: string;
  onSelectDate: (date: string) => void;
}) {
  const dzisStr = new Date().toLocaleDateString('sv-SE');
  
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(selectedDate + 'T00:00:00');
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const prevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  const nextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));

  const dni = useMemo(() => {
    const rok = viewDate.getFullYear();
    const miesiac = viewDate.getMonth();
    const pierwszyDzien = new Date(rok, miesiac, 1);
    const ostatniDzien = new Date(rok, miesiac + 1, 0);
    const dzienTygodnia = (pierwszyDzien.getDay() + 6) % 7; 
    
    const dniArray: (Date | null)[] = [];
    for (let i = 0; i < dzienTygodnia; i++) dniArray.push(null);
    for (let i = 1; i <= ostatniDzien.getDate(); i++) dniArray.push(new Date(rok, miesiac, i));
    return dniArray;
  }, [viewDate]);

  const dniTygodnia = ['PN', 'WT', 'ŚR', 'CZ', 'PT', 'SB', 'ND'];

  const typKolor = (typ: string) => {
    if (typ === 'mecz') return 'bg-red-500';
    if (typ === 'sparing') return 'bg-orange-500';
    if (typ === 'turniej') return 'bg-purple-500';
    return 'bg-blue-500';
  };

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4 md:mb-6">
        <button onClick={prevMonth} className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-white transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-center">
          <div className="text-base md:text-lg font-black text-white capitalize">{viewDate.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</div>
          <div className="text-[9px] text-green-400 font-bold uppercase tracking-widest mt-1">Bieżący miesiąc</div>
        </div>
        <button onClick={nextMonth} className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-white transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 md:gap-1 mb-2">
        {dniTygodnia.map((d) => (
          <div key={d} className="text-center text-[9px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest py-1 md:py-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 md:gap-2">
        {dni.map((d, i) => {
          if (!d) return <div key={`empty-${i}`} className="aspect-square" />;
          
          const dataStr = d.toLocaleDateString('sv-SE');
          const eventy = eventMap[dataStr] ?? [];
          const czyDzis = dataStr === dzisStr;
          const czyWybrany = dataStr === selectedDate;
          
          return (
            <button
              key={dataStr}
              onClick={() => onSelectDate(dataStr)}
              className={`aspect-square rounded-lg md:rounded-2xl flex flex-col items-center justify-center p-1 transition-all relative border ${
                czyWybrany
                  ? 'bg-blue-500/20 border-blue-400/50 shadow-[0_0_15px_rgba(59,130,246,0.3)] text-blue-300'
                  : czyDzis
                  ? 'bg-green-500/20 border-green-400/50 shadow-[0_0_15px_rgba(34,197,94,0.3)] text-green-300'
                  : 'bg-slate-800/30 border-transparent hover:bg-white/5 text-white/80'
              }`}
            >
              <span className={`text-xs md:text-base font-bold ${czyWybrany ? 'text-blue-400' : czyDzis ? 'text-green-400' : ''}`}>
                {d.getDate()}
              </span>
              
              {czyDzis && <div className="text-[7px] md:text-[8px] font-bold text-green-400 uppercase mt-0.5 leading-none">Dziś</div>}
              
              {eventy.length > 0 && (
                <div className="absolute bottom-1 md:bottom-2 flex gap-0.5 md:gap-1">
                  {eventy.slice(0, 3).map((e, idx) => (
                    <div key={idx} className={`w-1 h-1 md:w-1.5 md:h-1.5 rounded-full ${typKolor(e.typ)}`} />
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>
      
      <div className="hidden md:flex items-center justify-center gap-6 mt-8 pt-6 border-t border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500" /> Trening</div>
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500" /> Mecz</div>
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-500" /> Sparing</div>
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-purple-500" /> Turniej</div>
      </div>
    </div>
  );
}