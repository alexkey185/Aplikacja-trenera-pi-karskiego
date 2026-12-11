'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { CalendarDays, LayoutDashboard, Settings } from 'lucide-react';

const ITEMS = [
  { href: '/rodzic', label: 'Panel', icon: LayoutDashboard },
  { href: '/rodzic/kalendarz', label: 'Kalendarz', icon: CalendarDays },
  { href: '/rodzic/ustawienia', label: 'Ustawienia', icon: Settings },
] as const;

/**
 * Dolna nawigacja rodzica — odpowiednik `BottomNav` trenera, ale bez pozycji
 * z danymi drużyny (RLS ich nie wpuści).
 *
 * Wygląd jest **taki sam jak u trenera**: pasek „pływa” nad treścią —
 * zaokrąglone rogi, margines od krawędzi ekranu, cień i rozmyte tło, a aktywna
 * pozycja ma własną jasną pigułkę w kolorze marki. Wcześniej pasek był
 * przyklejony do dolnej krawędzi z górną linią, więc ta sama aplikacja miała
 * dwa różne charaktery nawigacji w zależności od roli.
 *
 * Trzy pozycje (Panel / Kalendarz / Ustawienia) mają min. 54 px wysokości,
 * czyli wygodny cel dla palca.
 */
export function RodzicBottomNav() {
  const pathname = usePathname();

  const aktywny = (href: string) =>
    pathname === href || (href !== '/rodzic' && pathname.startsWith(`${href}/`));

  // Podświetlenie zapala się na `pointerdown` (natychmiast po dotknięciu),
  // a nie dopiero po wyrenderowaniu nowego ekranu — tak samo jak w pasku
  // trenera. Stan pamięta ścieżkę wyboru, więc po nawigacji sam się zeruje.
  const [wybor, setWybor] = useState<{ href: string; sciezka: string | null } | null>(null);
  const optymistyczna = wybor && wybor.sciezka === pathname ? wybor.href : null;
  const czyAktywna = (href: string) => (optymistyczna ? optymistyczna === href : aktywny(href));

  return (
    <nav
      aria-label="Nawigacja rodzica (dolna)"
      className="fixed inset-x-2 bottom-[calc(0.5rem_+_env(safe-area-inset-bottom))] z-40 rounded-[22px] border border-line bg-surface-1/95 shadow-2xl shadow-black/50 backdrop-blur-xl md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-3 gap-1 p-1.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = czyAktywna(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onPointerDown={() => setWybor({ href: item.href, sciezka: pathname })}
                className={`flex min-h-[54px] touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-semibold leading-none transition-colors ${
                  isActive ? 'bg-green-500/15 text-ok' : 'text-fg-muted active:bg-surface-2'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
