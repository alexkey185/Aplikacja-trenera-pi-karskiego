'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
 * Powód istnienia: rodzic na telefonie przewija długi panel dziecka i nie miał
 * żadnego stałego punktu nawigacji. Trzy pozycje w pasku są zawsze pod ręką,
 * a każda ma min. 56 px wysokości — czyli wygodny cel dla palca.
 */
export function RodzicBottomNav() {
  const pathname = usePathname();

  const aktywny = (href: string) =>
    pathname === href || (href !== '/rodzic' && pathname.startsWith(`${href}/`));

  return (
    <nav
      aria-label="Nawigacja rodzica (dolna)"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-surface-2 bg-surface-1 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-3 p-0">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = aktywny(item.href);
          return (
            <li key={item.href} className="relative">
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-ok' : 'text-fg-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
