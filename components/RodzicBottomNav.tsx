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
 * Tak jak pasek trenera ma pływającą kapsułę odsuniętą od krawędzi
 * (`inset-x-3`), z pełnym zaokrągleniem, półprzezroczystym tłem
 * (`bg-surface-1/80`) z rozmyciem (`backdrop-blur-md`) i cieniem.
 * `bottom-[calc(...+var(--safe-bottom))]` unosi ją nad Home Indicatorem
 * iPhone'a (`--safe-bottom` = `env(safe-area-inset-bottom, 0px)`).
 * Aktywna pozycja świeci wyłącznie ikoną i podpisem w kolorze `text-ok`
 * (delikatna poświata tylko wokół ikony), więc oba panele mają jeden charakter
 * nawigacji.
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
      className="fixed inset-x-3 bottom-[calc(0.625rem_+_var(--safe-bottom))] z-40 rounded-full border border-line bg-surface-1/80 shadow-xl backdrop-blur-md md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-3 items-center px-1.5 py-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = czyAktywna(item.href);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onPointerDown={() => setWybor({ href: item.href, sciezka: pathname })}
                className={`flex min-h-[54px] touch-manipulation select-none flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[11px] font-semibold leading-none transition-colors ${
                  isActive ? 'text-ok' : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-ok/15' : ''
                  }`}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" strokeWidth={isActive ? 2.4 : 2} />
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
