'use client';

import { useState, useRef, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation'; // <-- DODANY IMPORT
import { Users, ChevronDown, Check, Settings, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { useMounted } from '@/lib/use-mounted';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import type { Druzyna } from '@/lib/druzyny-types';
import { zmienAktywnaDruzyne } from '@/app/(app)/actions';

/**
 * Pasek narzędzi nagłówka: przełącznik drużyny + skrót do zarządzania nimi.
 *
 * Nie ma tu ikony motywu. Motyw jest jeden dla całej aplikacji i zmienia się
 * wyłącznie w `/ustawienia` → „Wygląd”, a domyślnie działa tryb systemowy —
 * w codziennej pracy nie ma więc czego przełączać w nagłówku, a na telefonie
 * dodatkowa ikona tylko zwężała pasek obok przełącznika drużyn.
 */
export function TopBar({
  druzyny = [],
  activeId = null,
}: {
  druzyny?: Druzyna[];
  activeId?: string | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const mounted = useMounted();
  const [isPending, startTransition] = useTransition();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState({ top: 0, right: 0 });
  
  const router = useRouter(); // <-- INICJALIZACJA ROUTERA
  const activeDruzyna = druzyny.find(d => d.id === activeId);
  // Pusty stan ma jedną sensowną akcję: utworzenie pierwszej drużyny.
  // „Zarządzaj drużynami” prowadzi wtedy na ekran, na którym nic nie ma.
  const brakDruzyn = druzyny.length === 0;

  const toggleMenu = () => {
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
    setIsOpen(!isOpen);
  };

  const handleZmien = (id: string) => {
    if (id === activeId) {
      setIsOpen(false);
      return;
    }
    setIsOpen(false);
    
    startTransition(async () => {
      // 1. Zapisujemy nowe ciasteczko (serwer sprawdza dostęp do drużyny)
      const wynik = await zmienAktywnaDruzyne(id);
      if (wynik?.error) {
        toast.error('Nie udało się zmienić drużyny', { description: wynik.error });
        return;
      }
      // 2. Wymuszamy twarde odświeżenie całej strony (wyczyszczenie cache)
      router.refresh(); 
    });
  };

  const menuContent = isOpen && (
    <>
      <div 
        style={{ position: 'fixed', inset: 0, zIndex: 9998 }} 
        onClick={() => setIsOpen(false)} 
      />
      
      <div 
        style={{
          position: 'fixed',
          top: `${coords.top}px`,
          right: `${coords.right}px`,
          width: '260px',
          backgroundColor: 'var(--color-surface-1)',
          border: '1px solid var(--color-surface-3)',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
          zIndex: 9999,
          overflow: 'hidden'
        }}
      >
        <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
          {brakDruzyn ? (
            <div style={{ padding: '16px', textAlign: 'center', color: 'var(--color-fg-muted)', fontSize: '14px' }}>
              Nie masz jeszcze drużyn
            </div>
          ) : (
            druzyny.map((d) => (
              <button
                key={d.id}
                onClick={() => handleZmien(d.id)}
                disabled={isPending}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '12px 16px',
                  fontSize: '14px',
                  color: d.id === activeId ? 'var(--color-ok)' : 'var(--color-fg)',
                  backgroundColor: d.id === activeId ? 'var(--color-surface-2)' : 'transparent',
                  border: 'none',
                  cursor: isPending ? 'wait' : 'pointer',
                  textAlign: 'left',
                  opacity: isPending ? 0.5 : 1
                }}
              >
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: '8px' }}>
                  <span
                    aria-hidden
                    className={`mr-2 inline-block h-2 w-2 flex-shrink-0 rounded-full align-middle ${getKolorDruzyny(
                      d.kolor,
                    )}`}
                  />
                  {d.nazwa}
                </span>
                {d.id === activeId && <Check size={16} />}
              </button>
            ))
          )}
        </div>
        
        <div style={{ borderTop: '1px solid var(--color-surface-3)', padding: '8px', backgroundColor: 'var(--color-surface-2)' }}>
          <Link
            href={brakDruzyn ? '/druzyny/nowa' : '/druzyny'}
            onClick={() => setIsOpen(false)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              width: '100%',
              padding: '10px',
              backgroundColor: '#22c55e',
              color: 'var(--color-fg)',
              fontSize: '14px',
              fontWeight: 'bold',
              borderRadius: '8px',
              textDecoration: 'none'
            }}
          >
            {brakDruzyn ? (
              <>
                <Plus size={16} /> Dodaj drużynę
              </>
            ) : (
              <>
                <Settings size={16} /> Zarządzaj drużynami
              </>
            )}
          </Link>
        </div>
      </div>
    </>
  );

  return (
    <div className="relative z-[9999] flex items-center gap-1.5">
      <button 
        ref={buttonRef}
        onClick={toggleMenu}
        disabled={isPending}
        title={
          activeDruzyna ? `Aktywna drużyna: ${activeDruzyna.nazwa}` : 'Wybierz drużynę'
        }
        className="flex items-center gap-1.5 bg-surface-2 border border-surface-3 rounded-xl px-3 py-2 text-sm text-fg hover:bg-surface-3 transition-colors disabled:opacity-50 md:gap-2 md:px-4"
      >
        <Users className="w-4 h-4 text-ok flex-shrink-0" />
        {/* Szerokość liczona z viewportu, nie ze sztywnego limitu: przy 120px
            „KS Wielopole 2014” ucinało się do „KS Wielopole 2…”, choć w nagłówku
            było miejsce (logo 56 px + odstęp). 11rem rezerwy to miejsce na logo,
            padding głównego kontenera i sam przycisk (ikona + chevron + padding),
            więc tekst dostaje całą resztę i mieści pełną nazwę drużyny. */}
        <span className="font-semibold truncate max-w-[calc(100vw-11rem)] md:max-w-[280px]">
            {isPending ? 'Zmienianie...' : (activeDruzyna?.nazwa ?? 'Wybierz drużynę')}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {mounted && createPortal(menuContent, document.body)}
    </div>
  );
}