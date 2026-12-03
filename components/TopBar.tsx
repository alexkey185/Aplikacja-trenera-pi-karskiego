'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState({ top: 0, right: 0 });

  const activeDruzyna = druzyny.find(d => d.id === activeId);

  // Upewniamy się, że komponent jest zamontowany (wymóg dla portali w Next.js)
  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleMenu = () => {
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      // Obliczamy pozycję menu względem przycisku
      setCoords({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
    setIsOpen(!isOpen);
  };

  const menuContent = isOpen && (
    <>
      {/* Nakładka zamykająca menu */}
      <div 
        style={{ position: 'fixed', inset: 0, zIndex: 9998 }} 
        onClick={() => setIsOpen(false)} 
      />
      
      {/* Menu w React Portal - montowane bezpośrednio w body */}
      <div 
        style={{
          position: 'fixed',
          top: `${coords.top}px`,
          right: `${coords.right}px`,
          width: '260px',
          backgroundColor: '#0f172a', // Twarde ciemne tło
          border: '1px solid #334155',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
          zIndex: 9999,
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
  );

  return (
    <div className="relative z-[9999]">
      <button 
        ref={buttonRef}
        onClick={toggleMenu}
        className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white hover:bg-slate-700 transition-colors"
      >
        <Users className="w-4 h-4 text-green-400 flex-shrink-0" />
        <span className="font-semibold max-w-[150px] truncate">
            {activeDruzyna?.nazwa ?? 'Wybierz drużynę'}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Renderujemy menu przez portal tylko po stronie klienta */}
      {mounted && createPortal(menuContent, document.body)}
    </div>
  );
}