'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation'; // <-- DODANY IMPORT
import { Users, ChevronDown, Check, Settings, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { useModalBack } from '@/lib/modal-back';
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
  useModalBack({ otwarty: isOpen, onZamknij: () => setIsOpen(false) });
  const [isPending, startTransition] = useTransition();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ top: 0, right: 0 });

  // Kliknięcie/tapnięcie poza menu zamyka je, ale wyłącznie wtedy, gdy cel
  // leży POZA przyciskiem i POZA portalem menu. Wcześniej zewnętrzny handler
  // mógł odmontować menu, zanim Link zdążył wykonać nawigację.
  useEffect(() => {
    if (!isOpen) return;

    const pozaMenu = (zdarzenie: PointerEvent) => {
      const cel = zdarzenie.target as Node | null;
      if (!cel) return;
      if (buttonRef.current?.contains(cel)) return;
      if (dropdownRef.current?.contains(cel)) return;
      setIsOpen(false);
    };
    const escape = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', pozaMenu, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', pozaMenu, true);
      document.removeEventListener('keydown', escape);
    };
  }, [isOpen]);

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
    <div
      ref={dropdownRef}
      role="menu"
      aria-label="Wybór drużyny"
      data-testid="topbar-menu"
      style={{
        position: 'fixed',
        top: `${coords.top}px`,
        right: `${coords.right}px`,
        width: '260px',
        maxWidth: 'calc(100vw - 24px)',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-surface-3)',
        borderRadius: '12px',
        boxShadow: '0 25px 50px -12px var(--color-shadow)',
        zIndex: 9999,
        overflow: 'hidden',
        pointerEvents: 'auto',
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
            data-testid="topbar-zarzadzaj"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              width: '100%',
              minHeight: '44px',
              padding: '10px',
              backgroundColor: 'var(--color-ok-solid)',
              color: 'var(--color-on-ok)',
              fontSize: '14px',
              fontWeight: 'bold',
              borderRadius: '8px',
              textDecoration: 'none',
              touchAction: 'manipulation',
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
  );

  return (
    <div className="relative z-[9999] flex min-w-0 max-w-full items-center gap-[6px]">
      <button 
        ref={buttonRef}
        onClick={toggleMenu}
        disabled={isPending}
        data-testid="topbar-druzyna"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={
          activeDruzyna ? `Aktywna drużyna: ${activeDruzyna.nazwa}` : 'Wybierz drużynę'
        }
        className="flex min-h-[44px] min-w-0 max-w-full touch-manipulation items-center gap-[6px] rounded-xl border border-surface-3 bg-surface-2 px-[10px] py-[8px] text-[13px] text-fg transition-colors hover:bg-surface-3 disabled:opacity-50 md:min-h-0 md:gap-2 md:px-4 md:py-2 md:text-sm"
      >
        <Users className="w-4 h-4 text-ok flex-shrink-0" />
        {/* Szerokość liczona z viewportu, nie ze sztywnego limitu: przy 120px
            „KS Wielopole 2014” ucinało się do „KS Wielopole 2…”, choć w nagłówku
            było miejsce (logo 56 px + odstęp). Rezerwa 176 px jest w `px`, więc
            root font 24 px nie zwęża nazwy do 96 px; sam tekst też ma stałe
            13 px na telefonie i mieści pełną nazwę przy 360 px. */}
        <span className="min-w-0 max-w-[calc(100vw_-_176px)] truncate font-semibold leading-tight md:max-w-[280px] md:text-sm">
            {isPending ? 'Zmienianie...' : (activeDruzyna?.nazwa ?? 'Wybierz drużynę')}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {mounted && createPortal(menuContent, document.body)}
    </div>
  );
}