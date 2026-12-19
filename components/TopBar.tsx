'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation'; // <-- DODANY IMPORT
import { ChevronDown, Check, Settings, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';
import type { Druzyna } from '@/lib/druzyny-types';
import { getKolorDruzyny } from '@/lib/dashboard-prezentacja';
import { zmienAktywnaDruzyne } from '@/app/(app)/actions';

/**
 * Pasek narzędzi nagłówka: przełącznik drużyny + skrót do zarządzania nimi.
 *
 * Nie ma tu ikony motywu. Motyw jest jeden dla całej aplikacji i zmienia się
 * wyłącznie w `/ustawienia` → „Wygląd”, a domyślnie działa tryb systemowy —
 * w codziennej pracy nie ma więc czego przełączać w nagłówku, a na telefonie
 * dodatkowa ikona tylko zwężała pasek obok przełącznika drużyn.
 *
 * Herb klubu nie dubluje się tutaj: stoi w nagłówku strony (`PageHeader`).
 * W przełączniku — i na liście drużyn w menu — drużynę znaczy kropka w jej
 * kolorze (`getKolorDruzyny`). Wcześniej w przycisku był miniaturkowy herb
 * (albo tarcza `T.`), który przy 20 px zlewał się w plamę, konkurował z
 * herbem w nagłówku obok i zabierał 30 px szerokości nazwie drużyny.
 *
 * Mobilny Pulpit (`< md`) celowo nie renderuje tego paska: jego grafik obejmuje
 * wszystkie drużyny trenera, a herb stoi bezpośrednio obok powitania. Na
 * mobilnych podstronach drużyny (`/kadra`, `/statystyki`, `/sezon` itd.) oraz
 * na desktopie selektor zostaje bez zmian.
 */
export function TopBar({
  druzyny = [],
  activeId = null,
}: {
  druzyny?: Druzyna[];
  activeId?: string | null;
}) {
  const [otwarteNaSciezce, setOtwarteNaSciezce] = useState<string | null>(null);
  const mounted = useMounted();
  const sciezka = usePathname();
  // Menu jest otwarte tylko na ścieżce, na której je otwarto. Po nawigacji
  // `sciezka` się zmienia, więc menu zamyka się samo — bez efektu i bez
  // `setIsOpen` w `onClick` linku. Wcześniej synchroniczne zamknięcie przed
  // nawigacją kazało `useModalBack` (cleanup `usun()`) wołać `history.back()`,
  // zanim Next zdążył podmienić adres — na telefonie cofało to przejście do
  // `/druzyny`. Teraz `usun()` widzi inną ścieżkę i nie dotyka historii.
  const isOpen = otwarteNaSciezce === sciezka;
  const zamknij = () => setOtwarteNaSciezce(null);
  const przelacz = () =>
    setOtwarteNaSciezce((poprzednia) => (poprzednia === sciezka ? null : sciezka));
  useModalBack({ otwarty: isOpen, onZamknij: zamknij });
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
      setOtwarteNaSciezce(null);
    };
    const escape = (zdarzenie: KeyboardEvent) => {
      if (zdarzenie.key === 'Escape') setOtwarteNaSciezce(null);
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
    przelacz();
  };

  const handleZmien = (id: string) => {
    if (id === activeId) {
      zamknij();
      return;
    }
    zamknij();
    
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
        zIndex: 60,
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
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    minWidth: 0,
                    paddingRight: '8px',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ring-1 ring-line ${getKolorDruzyny(d.kolor)}`}
                  />
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {d.nazwa}
                  </span>
                </span>
                {d.id === activeId && <Check size={16} />}
              </button>
            ))
          )}
        </div>
        
        <div style={{ borderTop: '1px solid var(--color-surface-3)', padding: '8px', backgroundColor: 'var(--color-surface-2)' }}>
          <Link
            href={brakDruzyn ? '/druzyny/nowa' : '/druzyny'}
            onClick={() => {
              // Ta sama trasa (np. klik na `/druzyny` z `/druzyny`): nawigacji
              // nie będzie, więc zamykamy menu od razu. W innym przypadku menu
              // zamknie się samo po zmianie `sciezka`.
              const cel = brakDruzyn ? '/druzyny/nowa' : '/druzyny';
              if (sciezka === cel) zamknij();
            }}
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
    <div className="relative z-[60] flex min-w-0 max-w-full items-center gap-[6px]">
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
        {/* Kropka w kolorze aktywnej drużyny zamiast herbu — herb stoi w
            nagłówku strony, a przy 20 px zlewał się w plamę. `aria-hidden`,
            bo nazwa drużyny obok niesie całą informację. */}
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ring-1 ring-line ${getKolorDruzyny(activeDruzyna?.kolor)}`}
        />
        {/* Szerokość liczona z viewportu, nie ze sztywnego limitu: przy 120px
            „KS Wielopole 2014” ucinało się do „KS Wielopole 2…”, choć w nagłówku
            było miejsce (herb 56 px + odstęp). Rezerwa 176 px jest w `px`, więc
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