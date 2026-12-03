'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Users, ChevronDown, Check, Plus } from 'lucide-react';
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
    <div className="relative z-50">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-[#0f172a] border border-white/10 rounded-xl px-3 py-2 text-sm text-white hover:bg-slate-800 transition-colors"
      >
        <Users className="w-4 h-4 text-green-400 flex-shrink-0" />
        <span className="font-semibold max-w-[200px] truncate">
            {activeDruzyna?.nazwa ?? 'Drużyna'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-64 bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-fadeIn">
          <div className="py-1 max-h-60 overflow-y-auto">
            {druzyny.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-400 text-center">
                Brak drużyn. Utwórz pierwszą poniżej.
              </div>
            ) : (
              druzyny.map((d) => (
                <Link
                  key={d.id}
                  href={`/dashboard?druzyna=${d.id}`}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-800 transition-colors ${
                    d.id === activeId ? 'text-green-400 bg-slate-800/50' : 'text-white/80'
                  }`}
                >
                  <span className="whitespace-nowrap pr-2 truncate">{d.nazwa}</span>
                  {d.id === activeId && <Check className="w-4 h-4 flex-shrink-0" />}
                </Link>
              ))
            )}
          </div>
          
          {/* SEKCJA DODAWANIA DRUŻYNY */}
          <div className="border-t border-slate-700 p-1 bg-slate-800/30">
            <Link
              href="/druzyny/nowa"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 text-sm text-green-400 hover:bg-green-500/10 rounded-lg transition-colors font-semibold"
            >
              <Plus className="w-4 h-4" />
              Dodaj nową drużynę
            </Link>
            <Link
              href="/druzyny"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-white hover:bg-slate-700/50 rounded-lg transition-colors mt-1"
            >
              Zarządzaj drużynami
            </Link>
          </div>
        </div>
      )}
    </div>
  );
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Users, ChevronDown, Check, Plus } from 'lucide-react';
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
        className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white hover:bg-slate-700 transition-colors"
      >
        <Users className="w-4 h-4 text-green-400 flex-shrink-0" />
        <span className="font-semibold max-w-[150px] truncate">
            {activeDruzyna?.nazwa ?? 'Wybierz drużynę'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          {/* Niewidzialna nakładka, która zamyka menu po kliknięciu poza nim */}
          <div 
            className="fixed inset-0 z-[90]" 
            onClick={() => setIsOpen(false)} 
          />
          
          <div className="absolute right-0 top-full mt-2 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-[100]">
            <div className="max-h-60 overflow-y-auto py-1">
              {druzyny.length === 0 ? (
                <div className="px-4 py-3 text-sm text-slate-400 text-center">
                  Brak drużyn w bazie
                </div>
              ) : (
                druzyny.map((d) => (
                  <Link
                    key={d.id}
                    href={`/dashboard?druzyna=${d.id}`}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center justify-between px-4 py-2.5 text-sm hover:bg-slate-800 transition-colors ${
                      d.id === activeId ? 'text-green-400 bg-slate-800/50' : 'text-white'
                    }`}
                  >
                    <span className="whitespace-nowrap pr-2 truncate">{d.nazwa}</span>
                    {d.id === activeId && <Check className="w-4 h-4 flex-shrink-0" />}
                  </Link>
                ))
              )}
            </div>
            
            {/* Wyraźny przycisk dodawania na dole */}
            <div className="border-t border-slate-700 p-2 bg-slate-800/30">
              <Link
                href="/druzyny/nowa"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-green-500 hover:bg-green-400 text-white text-sm font-bold rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" /> Dodaj drużynę
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}