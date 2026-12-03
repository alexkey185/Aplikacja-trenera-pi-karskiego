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
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-sm text-white hover:bg-slate-800 transition-colors"
      >
        <Users className="w-4 h-4 text-green-400" />
        <span className="font-semibold max-w-[120px] truncate">
            {activeDruzyna?.nazwa ?? 'Drużyna'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-56 bg-slate-900 border border-white/10 rounded-xl shadow-xl overflow-hidden z-50 animate-fadeIn">
          <div className="py-1">
            {druzyny.map((d) => (
              <Link
                key={d.id}
                href={`/dashboard?druzyna=${d.id}`}
                onClick={() => setIsOpen(false)}
                className={`flex items-center justify-between px-4 py-2 text-sm hover:bg-white/5 transition-colors ${d.id === activeId ? 'text-green-400' : 'text-white/80'}`}
              >
                <span className="truncate">{d.nazwa}</span>
                {d.id === activeId && <Check className="w-4 h-4" />}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}