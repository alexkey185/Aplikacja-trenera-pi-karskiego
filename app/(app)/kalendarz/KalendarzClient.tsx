'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, ChevronRight, Calendar as CalendarIcon, Trophy, Flame, Target, Download, Settings2 } from 'lucide-react';
import { PanelMiesiaca } from './PanelMiesiaca';
import { getDzisISO } from '@/lib/dates';

export type TreningZFrekwencja = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  przeciwnik: string | null;
  miejsce: string | null;
  notatki: string | null;
  cykl_id: string | null;
  is_home: boolean | null;
  wynik_gospodarzy: number | null;
  wynik_gosci: number | null;
  obecni: number;
  nieobecni: number;
  druzyna_nazwa?: string | null; // Dodane z nowego RPC
  druzyna_kolor?: string | null; // Dodane z nowego RPC
};

// Funkcja pomocnicza tłumacząca nazwę koloru z bazy na klasę Tailwind
export const getKolorDruzyny = (kolor: string | null | undefined) => {
  switch (kolor) {
    case 'green': return 'bg-green-500';
    case 'blue': return 'bg-blue-500';
    case 'purple': return 'bg-purple-500';
    case 'orange': return 'bg-orange-500';
    case 'red': return 'bg-red-500';
    case 'yellow': return 'bg-yellow-500';
    case 'pink': return 'bg-pink-500';
    case 'slate': return 'bg-slate-500';
    default: return 'bg-blue-500'; 
  }
};

const getKolorBorder = (kolor: string | null | undefined) => {
  switch (kolor) {
    case 'green': return 'border-l-green-500';
    case 'blue': return 'border-l-blue-500';
    case 'purple': return 'border-l-purple-500';
    case 'orange': return 'border-l-orange-500';
    case 'red': return 'border-l-red-500';
    case 'yellow': return 'border-l-yellow-500';
    case 'pink': return 'border-l-pink-500';
    case 'slate': return 'border-l-slate-500';
    default: return 'border-l-blue-500';
  }
};

export function KalendarzClient({ initialTreningi }: { initialTreningi: TreningZFrekwencja[] }) {
  const dzisStr = getDzisISO();
  const [selectedDate, setSelectedDate] = useState<string>(dzisStr);

  const eventMap = initialTreningi.reduce((acc, t) => {
    const dateStr = t.data.split('T')[0]; 
    if (!acc[dateStr]) acc[dateStr] = [];
    acc[dateStr].push(t);
    return acc;
  }, {} as Record<string, TreningZFrekwencja[]>);

  const selectedEvents = eventMap[selectedDate] ?? [];
  const selectedDateObj = new Date(selectedDate + 'T00:00:00');

  const stats = {
    treningi: initialTreningi.filter(t => t.typ === 'trening').length,
    mecze: initialTreningi.filter(t => t.typ === 'mecz').length,
    sparingi: initialTreningi.filter(t => t.typ === 'sparing').length,
    turnieje: initialTreningi.filter(t => t.typ === 'turniej').length,
  };

  const nadchodzace = initialTreningi
    .filter(t => t.data >= dzisStr)
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, 3);

  return (
    <div className="w-full max-w-[1400px] mx-auto pb-24">
      
      <header className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{initialTreningi.length} wydarzeń w tym miesiącu</p>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-semibold text-slate-300 transition-colors">
            <Download className="w-3.5 h-3.5" /> Eksport
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-semibold text-slate-300 transition-colors">
            <Settings2 className="w-3.5 h-3.5" /> Skróty
          </button>
        </div>
      </header>

      <div className="mb-6 rounded-2xl bg-gradient-to-r from-green-500/10 via-green-500/5 to-transparent border border-green-500/20 p-4 flex items-center gap-4">
        <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/30 flex-shrink-0">
          <CalendarIcon className="w-5 h-5 md:w-6 md:h-6 text-white" />
        </div>
        <div>
          <div className="text-[10px] font-bold text-green-400 uppercase tracking-widest mb-1">
            Dzisiaj · {new Date().toLocaleDateString('pl-PL', { day: '2-digit', month: 'long' })}
          </div>
          <div className="font-bold text-white text-sm md:text-base">
            {selectedEvents.length === 0 ? 'Brak wydarzeń' : `Masz ${selectedEvents.length} zaplanowane wydarzenia`}
          </div>
        </div>
      </div>

      <div className="hidden md:grid grid-cols-4 gap-3 mb-6">
        <StatCard label="TRENINGI" value={stats.treningi} color="blue" icon={CalendarIcon} />
        <StatCard label="MECZE" value={stats.mecze} color="red" icon={Trophy} />
        <StatCard label="SPARINGI" value={stats.sparingi} color="orange" icon={Flame} />
        <StatCard label="TURNIEJE" value={stats.turnieje} color="purple" icon={Target} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        <div className="xl:col-span-2 bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-4 md:p-6 shadow-2xl">
          <PanelMiesiaca eventMap={eventMap} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
        </div>

        <div className="space-y-6">
           <div className="bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-5 shadow-2xl">
              <div className="flex items-start justify-between mb-4 md:mb-6">
                 <div className="flex items-center gap-3">
                    <span className="text-3xl md:text-4xl font-black text-white leading-none">{selectedDateObj.getDate()}</span>
                    <div>
                       <div className="text-sm font-bold text-white capitalize">{selectedDateObj.toLocaleDateString('pl-PL', { weekday: 'long' })}</div>
                       <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest">{selectedDateObj.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</div>
                    </div>
                 </div>
                 {selectedDate === dzisStr && (
                    <span className="px-2 py-1 rounded bg-green-500/10 border border-green-500/20 text-[10px] font-bold text-green-400 uppercase">Dziś</span>
                 )}
              </div>

              <div className="flex flex-col items-center justify-center py-4 md:py-6 text-center border-t border-slate-800">
                 <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-slate-800/50 border border-slate-700 flex items-center justify-center mb-3 md:mb-4">
                    <CalendarIcon className="w-5 h-5 md:w-6 md:h-6 text-slate-400" />
                 </div>
                 <div className="font-bold text-white mb-1 text-sm md:text-base">
                    {selectedEvents.length === 0 ? 'Brak wydarzeń' : 'Zaplanowane wydarzenia'}
                 </div>
                 <div className="text-xs text-slate-500 mb-4 md:mb-6 max-w-[250px]">
                    {selectedEvents.length === 0 ? 'Nic nie zaplanowano na ten dzień.' : 'Kliknij wydarzenie poniżej, aby zarządzać obecnością.'}
                 </div>
                 <Link href={`/kalendarz/nowy?data=${selectedDate}`} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 text-white text-xs font-bold transition-colors">
                    <Plus className="w-4 h-4" /> Dodaj wydarzenie
                 </Link>
              </div>

              {selectedEvents.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-800 space-y-2">
                   {selectedEvents.map(t => (
                     <Link key={t.id} href={`/kalendarz/${t.id}/obecnosc`} className={`flex items-center justify-between p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 transition-colors border-l-4 ${getKolorBorder(t.druzyna_kolor)}`}>
                        <div>
                           <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">{t.druzyna_nazwa || 'Drużyna'}</div>
                           <div className="text-sm font-bold text-white capitalize">{t.typ} {t.przeciwnik ? `vs ${t.przeciwnik}` : ''}</div>
                           <div className="text-xs text-slate-400">{t.godzina} · {t.miejsce}</div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-500" />
                     </Link>
                   ))}
                </div>
              )}
           </div>

           <div className="hidden md:block bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-5 shadow-2xl">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                <Flame className="w-3.5 h-3.5 text-red-400" /> NAJBLIŻSZE 3 WYDARZENIA
              </h3>
              <div className="space-y-2">
                 {nadchodzace.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-4">Brak wydarzeń</div>
                 ) : (
                    nadchodzace.map(t => {
                       const d = new Date(t.data + 'T00:00:00');
                       return (
                          <Link key={t.id} href={`/kalendarz/${t.id}/obecnosc`} className={`flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800 transition-colors group border-l-2 ${getKolorBorder(t.druzyna_kolor)}`}>
                             <div className="w-10 h-10 rounded-lg bg-[#1e293b] flex flex-col items-center justify-center text-white">
                                <span className="text-[9px] font-bold leading-none mb-0.5">{String(d.getMonth()+1).padStart(2,'0')}</span>
                                <span className="text-xs font-black leading-none">{d.getDate()}</span>
                             </div>
                             <div className="flex-1 min-w-0">
                                <div className="text-[10px] text-slate-400 uppercase truncate">{t.druzyna_nazwa}</div>
                                <div className="text-xs font-bold text-white truncate capitalize">{t.godzina} · {t.typ}</div>
                             </div>
                             <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-white transition-colors" />
                          </Link>
                       )
                    })
                 )}
              </div>
           </div>
        </div>
      </div>

      <Link 
        href={`/kalendarz/nowy?data=${selectedDate}`}
        className="fixed bottom-24 md:bottom-8 right-6 md:right-8 z-40 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center text-white shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-all hover:scale-110 active:scale-95"
      >
        <Plus className="w-6 h-6" strokeWidth={3} />
      </Link>
    </div>
  );
}

function StatCard({ label, value, color, icon: Icon }: { label: string, value: number, color: string, icon: any }) {
  const colorMap: any = {
    blue: 'from-[#1e293b] to-[#0f172a] border-blue-500/20 text-blue-400',
    red: 'from-[#1e293b] to-[#0f172a] border-red-500/20 text-red-400',
    orange: 'from-[#1e293b] to-[#0f172a] border-orange-500/20 text-orange-400',
    purple: 'from-[#1e293b] to-[#0f172a] border-purple-500/20 text-purple-400',
  };
  return (
    <div className={`bg-gradient-to-br ${colorMap[color]} border rounded-2xl p-4 flex items-center gap-4 shadow-sm`}>
       <div className="w-10 h-10 rounded-xl bg-black/30 flex items-center justify-center shrink-0">
         <Icon className="w-5 h-5" />
       </div>
       <div>
         <div className="text-2xl font-black text-white leading-none mb-1">{value}</div>
         <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{label}</div>
       </div>
    </div>
  );
}