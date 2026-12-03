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
          {/* Nakładka zamykająca menu po kliknięciu poza nim */}
          <div 
            className="fixed inset-0 z-[90]" 
            onClick={() => setIsOpen(false)} 
          />
          
          {/* MENU Z TWARDYMI STYLAMI INLINE - GWARANCJA BRAKU PRZEZROCZYSTOŚCI */}
          <div 
            style={{
              position: 'absolute',
              right: 0,
              top: '100%',
              marginTop: '8px',
              width: '260px',
              backgroundColor: '#0f172a', // Twardy, ciemny kolor tła
              border: '1px solid #334155', // Widoczna ramka
              borderRadius: '12px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3)', // Głęboki cień
              zIndex: 100,
              overflow: 'hidden'
            }}
          >
            <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
              {druzyny.length === 0 ? (
                <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
                  Brak drużyn w bazie
                </div>
              ) : (
                druzyny.map((d) => (
                  <Link
                    key={d.id}
                    href={`/dashboard?druzyna=${d.id}`}
                    onClick={() => setIsOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 16px',
                      fontSize: '14px',
                      color: d.id === activeId ? '#4ade80' : '#ffffff',
                      backgroundColor: d.id === activeId ? '#1e293b' : 'transparent',
                      textDecoration: 'none',
                      transition: 'background-color 0.2s'
                    }}
                  >
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: '8px' }}>
                      {d.nazwa}
                    </span>
                    {d.id === activeId && <Check size={16} />}
                  </Link>
                ))
              )}
            </div>
            
            {/* Przycisk dodawania na dole */}
            <div style={{ borderTop: '1px solid #334155', padding: '8px', backgroundColor: '#1e293b' }}>
              <Link
                href="/druzyny/nowa"
                onClick={() => setIsOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '10px',
                  backgroundColor: '#22c55e',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  borderRadius: '8px',
                  textDecoration: 'none'
                }}
              >
                <Plus size={16} /> Dodaj drużynę
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}