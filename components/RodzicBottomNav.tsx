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
 * Kontener jest 1:1 z paskiem trenera (`MobilnaNawigacjaAndroid.tsx` /
 * `MobilnaNawigacjaIos.tsx`): 12 px marginesu bocznego (`inset-x-0 mx-3`),
 * pełne zaokrąglenie, to samo półprzezroczyste szkło (`bg-surface-1/80` +
 * `backdrop-blur-md`), ramka `border-line`, cień `shadow-shadow/20` i
 * wewnętrzny padding `p-1.5`. Dół leży przy samej krawędzi ekranu (`bottom-0`),
 * bez offsetu na safe area — dokładnie jak w pasku trenera.
 *
 * Trzy pozycje (Panel / Kalendarz / Ustawienia) mają min. 48 px wysokości,
 * ikony 18 px i podpisy 10 px — dokładnie jak pięć zakładek trenera. Aktywna
 * pozycja dostaje tę samą zieloną poświatę wokół ikony i zielony podpis.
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
      className="fixed inset-x-0 bottom-0 z-40 mx-3 rounded-full border border-line bg-surface-1/80 p-1.5 shadow-xl shadow-shadow/20 backdrop-blur-md md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-3 items-center gap-0.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = czyAktywna(item.href);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                prefetch={true}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                onPointerDown={() => setWybor({ href: item.href, sciezka: pathname })}
                className={`flex min-h-[48px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-[10px] font-semibold leading-none transition-colors ${
                  isActive
                    ? 'text-ok'
                    : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? 'bg-ok/15 shadow-[0_0_14px_var(--color-ok-glow)] ring-1 ring-ok/30'
                      : ''
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px] flex-shrink-0"
                    strokeWidth={isActive ? 2.4 : 2}
                  />
                </div>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
