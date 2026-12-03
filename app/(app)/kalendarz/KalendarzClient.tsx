'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, ChevronRight, Calendar as CalendarIcon, Trophy, Flame, Target, Download, Settings2, MapPin, Clock } from 'lucide-react';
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
};

export function KalendarzClient({ initialTreningi }: { initialTreningi: TreningZFrekwencja[] }) {
  const dzisStr = getDzisISO();
  const [selectedDate, setSelectedDate] = useState<string>(dzisStr);

  // Grupowanie dla Desktopu
  const eventMap = initialTreningi.reduce((acc, t) => {
    if (!acc[t.data]) acc[t.data] = [];
    acc[t.data].push(t);
    return acc;
  }, {} as Record<string, TreningZFrekwencja[]>);

  const selectedEvents = eventMap[selectedDate] ?? [];
  const selectedDateObj = new Date(selectedDate + 'T00:00:00');

  // Statystyki
  const stats = {
    treningi: initialTreningi.filter(t => t.typ === 'trening').length,
    mecze: initialTreningi.filter(t => t.typ === 'mecz').length,
    sparingi: initialTreningi.filter(t => t.typ === 'sparing').length,
    turnieje: initialTreningi.filter(t => t.typ === 'turniej').length,
  };

  // Najbliższe wydarzenia
  const nadchodzace = initialTreningi
    .filter(t => t.data >= dzisStr)
    .sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina))
    .slice(0, 3);

  // Grupowanie dla Mobile (Lista chronologiczna)
  const sortedTreningi = [...initialTreningi].sort((a, b) => a.data.localeCompare(b.data) || a.godzina.localeCompare(b.godzina));

  return (
    <div className="w-full max-w-[1400px] mx-auto">
      
      {/* =========================================================
          WIDOK DESKTOPOWY (Pełny, z bajerami)
          ========================================================= */}
      <div className="hidden md:block pb-24 animate-fadeIn">
        
        {/* NAGŁÓWEK */}
        <header className="mb-6 flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-2xl bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/20">
                <CalendarIcon className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-2xl font-black text-white tracking-tight">Kalendarz</h1>
            </div>
            <p className="text-sm text-slate-400 ml-13">{initialTreningi.length} wydarzeń w tym miesiącu</p>
          </div>
          
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-semibold text-slate-300 transition-colors">
              <Download className="w-3.5 h-3.5" /> Eksport
            </button>
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-semibold text-slate-300 transition-colors">
              <Settings2 className="w-3.5 h-3.5" /> Skróty
            </button>
          </div>
        </header>

        {/* BANER DZISIAJ */}
        <div className="mb-6 rounded-2xl bg-gradient-to-r from-green-500/10 via-green-500/5 to-transparent border border-green-500/20 p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/30 flex-shrink-0">
            <CalendarIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-[10px] font-bold text-green-400 uppercase tracking-widest mb-1">
              Dzisiaj · {new Date().toLocaleDateString('pl-PL', { day: '2-digit', month: 'long' })}
            </div>
            <div className="font-bold text-white text-base">
              {selectedEvents.length === 0 ? 'Brak wydarzeń' : `Masz ${selectedEvents.length} zaplanowane wydarzenia`}
            </div>
            <div className="text-xs text-green-300/60 mt-0.5">
              {selectedEvents.length === 0 ? 'Nic nie zaplanowano na dziś' : 'Sprawdź szczegóły w kalendarzu'}
            </div>
          </div>
        </div>

        {/* KAFELKI STATYSTYK */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          <StatCard label="TRENINGI" value={stats.treningi} color="blue" icon={CalendarIcon} />
          <StatCard label="MECZE" value={stats.mecze} color="red" icon={Trophy} />
          <StatCard label="SPARINGI" value={stats.sparingi} color="orange" icon={Flame} />
          <StatCard label="TURNIEJE" value={stats.turnieje} color="purple" icon={Target} />
        </div>

        {/* GŁÓWNA SIATKA */}
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-6 shadow-2xl">
            <PanelMiesiaca eventMap={eventMap} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
          </div>

          <div className="space-y-6">
             <div className="bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-5 shadow-2xl">
                <div className="flex items-start justify-between mb-6">
                   <div className="flex items-center gap-3">
                      <span className="text-4xl font-black text-white leading-none">{selectedDateObj.getDate()}</span>
                      <div>
                         <div className="text-sm font-bold text-white capitalize">{selectedDateObj.toLocaleDateString('pl-PL', { weekday: 'long' })}</div>
                         <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest">{selectedDateObj.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</div>
                      </div>
                   </div>
                   {selectedDate === dzisStr && (
                      <span className="px-2 py-1 rounded bg-green-500/10 border border-green-500/20 text-[10px] font-bold text-green-400 uppercase">Dzisiaj</span>
                   )}
                </div>

                <div className="flex flex-col items-center justify-center py-6 text-center border-t border-slate-800">
                   <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700 flex items-center justify-center mb-4">
                      <CalendarIcon className="w-6 h-6 text-slate-400" />
                   </div>
                   <div className="font-bold text-white mb-1">
                      {selectedEvents.length === 0 ? 'Brak wydarzeń' : 'Zaplanowane wydarzenia'}
                   </div>
                   <div className="text-xs text-slate-500 mb-6 max-w-[200px]">
                      {selectedEvents.length === 0 ? 'Nic nie zaplanowano na ten dzień.' : 'Kliknij wydarzenie poniżej, aby zarządzać obecnością.'}
                   </div>
                   <Link href={`/kalendarz/nowy?data=${selectedDate}`} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-white text-xs font-bold transition-colors">
                      <Plus className="w-4 h-4" /> Dodaj wydarzenie
                   </Link>
                </div>
             </div>

             <div className="bg-[#0f172a]/90 border border-slate-800 rounded-3xl p-5 shadow-2xl">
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
                            <Link key={t.id} href={`/kalendarz/${t.id}/obecnosc`} className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800 transition-colors group">
                               <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex flex-col items-center justify-center text-blue-400">
                                  <span className="text-[9px] font-bold leading-none mb-0.5">{String(d.getMonth()+1).padStart(2,'0')}</span>
                                  <span className="text-xs font-black leading-none">{d.getDate()}</span>
                               </div>
                               <div className="flex-1 min-w-0">
                                  <div className="text-xs font-bold text-white truncate capitalize">{t.godzina} · {t.typ}</div>
                                  <div className="text-[10px] text-slate-500 truncate">{t.typ}</div>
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
      </div>

      {/* =========================================================
          WIDOK MOBILNY (Lista, bez blura, maksymalna szybkość)
          ========================================================= */}
      <div className="md:hidden pb-28">
        {/* Nagłówek Mobile */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-white">Kalendarz</h1>
            <p className="text-xs text-slate-400">{initialTreningi.length} wydarzeń</p>
          </div>
          <Link 
            href={`/kalendarz/nowy?data=${dzisStr}`}
            className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white"
          >
            <Plus className="w-5 h-5" />
          </Link>
        </div>

        {/* Lista wydarzeń (Mobile) */}
        <div className="space-y-4">
          {sortedTreningi.length === 0 ? (
             <div className="text-center text-slate-500 py-10 text-sm">Brak zaplanowanych wydarzeń.</div>
          ) : (
            sortedTreningi.map((t) => {
              const d = new Date(t.data + 'T00:00:00');
              const isToday = t.data === dzisStr;
              return (
                <div 
                  key={t.id} 
                  className={`p-4 rounded-2xl border ${isToday ? 'bg-green-500/10 border-green-500/30' : 'bg-slate-900 border-slate-800'}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex gap-3">
                      {/* Kafelek z datą */}
                      <div className={`flex flex-col items-center justify-center w-12 h-14 rounded-xl flex-shrink-0 ${isToday ? 'bg-green-500 text-white' : 'bg-slate-800 text-slate-300'}`}>
                        <span className="text-[10px] font-bold uppercase">{d.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.','')}</span>
                        <span className="text-xl font-black leading-none">{d.getDate()}</span>
                      </div>
                      
                      <div>
                        <h3 className="font-bold text-white capitalize text-sm">{t.typ} {t.przeciwnik ? `vs ${t.przeciwnik}` : ''}</h3>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                          <Clock className="w-3 h-3" /> {t.godzina}
                        </div>
                        {t.miejsce && (
                          <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                            <MapPin className="w-3 h-3" /> {t.miejsce}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Przyciski akcji na dole karty */}
                  <div className="flex gap-2 mt-3 pt-3 border-t border-slate-800/50">
                     <Link 
                       href={`/kalendarz/${t.id}/obecnosc`}
                       className="flex-1 py-2 rounded-lg bg-slate-800 text-center text-xs font-bold text-white active:bg-slate-700 transition-colors"
                     >
                       Obecność
                     </Link>
                     <Link 
                       href={`/kalendarz/${t.id}/edytuj`}
                       className="flex-1 py-2 rounded-lg bg-slate-800 text-center text-xs font-bold text-white active:bg-slate-700 transition-colors"
                     >
                       Edytuj
                     </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PRZYCISK DODAWANIA (FAB) - tylko Desktop */}
      <Link 
        href={`/kalendarz/nowy?data=${selectedDate}`}
        className="hidden md:flex fixed bottom-8 right-8 z-40 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 items-center justify-center text-white shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-all hover:scale-110 active:scale-95"
      >
        <Plus className="w-6 h-6" strokeWidth={3} />
      </Link>
    </div>
  );
}

// Kafelki statystyk (tylko Desktop)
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