'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Users, ChevronDown, Check } from 'lucide-react';
import type { Druzyna } from '@/lib/druzyny-types';

export function TopBar({
  druzyny = [],
  activeId = null,
}: {
  druzyny?: Druzyna[];
  activeId?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const activeDruzyna = druzyny.find(d => d.id === activeId);

  return (
    // Dodano relative i z-50, aby cały komponent był ponad innymi elementami strony
    <div className="relative z-50">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-[#0f172a] border border-white/10 rounded-xl px-3 py-2 text-sm text-white hover:bg-slate-800 transition-colors"
      >
        <Users className="w-4 h-4 text-green-400 flex-shrink-0" />
        {/* Zwiększono max-w ze 120px na 200px, aby dłuższe nazwy były widoczne */}
        <span className="font-semibold max-w-[200px] truncate">
            {activeDruzyna?.nazwa ?? 'Drużyna'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        // Twarde, ciemne tło (bg-[#0f172a]) zapobiega prześwitywaniu elementów pod spodem
        <div className="absolute top-full right-0 mt-2 w-64 bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-fadeIn">
          <div className="py-1">
            {druzyny.map((d) => (
              <Link
                key={d.id}
                href={`/dashboard?druzyna=${d.id}`}
                onClick={() => setIsOpen(false)}
                className={`flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-800 transition-colors ${
                  d.id === activeId ? 'text-green-400 bg-slate-800/50' : 'text-white/80'
                }`}
              >
                {/* Usunięto przycinanie tekstu (truncate), aby nazwa była w 100% widoczna */}
                <span className="whitespace-nowrap pr-2">{d.nazwa}</span>
                {d.id === activeId && <Check className="w-4 h-4 flex-shrink-0" />}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}