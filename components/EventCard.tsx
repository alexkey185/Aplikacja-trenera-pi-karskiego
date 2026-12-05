'use client';

import Link from 'next/link';
import { MapPin, Clock, ClipboardCheck, Pencil } from 'lucide-react';
import { DeleteEventButtonLazy } from '@/components/DeleteEventButtonLazy';

type EventCardProps = {
  trening: {
    id: number;
    godzina: string;
    typ: string;
    przeciwnik?: string | null;
    miejsce?: string | null;
    is_home?: boolean | null;
    cykl_id?: string | null;
    wynik_gospodarzy?: number | null;
    wynik_gosci?: number | null;
    druzyna_nazwa?: string | null;
    druzyna_kolor?: string | null;
  };
  variant?: 'full' | 'compact';
  stats?: { obecni: number; nieobecni: number };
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

const getKolorBadge = (kolor: string | null | undefined) => {
  switch (kolor) {
    case 'green': return 'bg-green-500/10 text-green-400 border-green-500/20';
    case 'blue': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    case 'purple': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    case 'orange': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
    case 'red': return 'bg-red-500/10 text-red-400 border-red-500/20';
    case 'yellow': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
    case 'pink': return 'bg-pink-500/10 text-pink-400 border-pink-500/20';
    case 'slate': return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    default: return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
  }
};

export function EventCard({ trening, variant = 'full', stats }: EventCardProps) {
  const isMecz = trening.typ === 'mecz' || trening.typ === 'sparing' || trening.typ === 'turniej';

  return (
    <div className={`bg-[#1e293b]/60 border border-slate-700/50 border-l-4 ${getKolorBorder(trening.druzyna_kolor)} rounded-2xl p-3 md:p-4 flex flex-col gap-2 shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            {trening.druzyna_nazwa && (
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getKolorBadge(trening.druzyna_kolor)}`}>
                {trening.druzyna_nazwa}
              </span>
            )}
            
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white capitalize">
              {trening.typ}
              {trening.przeciwnik && <span className="text-slate-400 font-medium">vs {trening.przeciwnik}</span>}
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {trening.godzina}</span>
            {trening.miejsce && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {trening.miejsce}</span>}
          </div>
        </div>
        
        <div className="flex items-start gap-2 flex-shrink-0">
          {isMecz && trening.wynik_gospodarzy !== null && trening.wynik_gosci !== null && (
            <div className="bg-[#0f172a] border border-slate-700 rounded-lg px-3 py-1 text-center">
               <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-0.5">Wynik</div>
               <div className="text-lg font-black text-white leading-none">
                 {trening.wynik_gospodarzy} : {trening.wynik_gosci}
               </div>
             </div>
          )}

          {variant === 'full' && (
            <div className="flex items-center gap-1.5">
              <Link
                href={`/kalendarz/${trening.id}/edytuj`}
                className="w-8 h-8 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-400/20 hover:border-blue-400/50 flex items-center justify-center text-blue-400 transition-colors"
                title="Edytuj wydarzenie"
                aria-label="Edytuj wydarzenie"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Link>

              <DeleteEventButtonLazy
                id={trening.id}
                cyklId={trening.cykl_id}
                size="sm"
                variant="icon"
              />
            </div>
          )}
        </div>
      </div>

      {variant === 'full' && (
        <div className="flex items-center gap-2 mt-2 pt-3 border-t border-slate-700/50">
          <Link
            href={`/kalendarz/${trening.id}/obecnosc`}
            className="flex-1 flex items-center justify-center gap-1.5 bg-green-500/10 hover:bg-green-500/20 text-green-400 text-xs font-bold py-2 rounded-lg transition-colors"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Obecność
          </Link>

          {stats && (
            <div className="flex items-center gap-2 px-2">
              <span className="text-[10px] text-slate-400">Ob.: <span className="text-green-400 font-bold">{stats.obecni}</span></span>
              <span className="text-[10px] text-slate-400">Nieob.: <span className="text-red-400 font-bold">{stats.nieobecni}</span></span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}