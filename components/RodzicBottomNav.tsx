'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, LayoutDashboard, Settings } from 'lucide-react';
import { ramkaKapsulyPointerDown, trafienieWRamkeKapsuly } from './nawigacja/kapsula';
import { useOptymistycznyWybor } from './nawigacja/uzycie-wyboru';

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
 * `MobilnaNawigacjaIos.tsx`): ta sama szklana kapsuła (`nav-glass-pill`,
 * 12 px marginesu bocznego, `p-1.5`, 62 px wysokości), ten sam dół
 * `bottom-[var(--nav-bottom)]` (12 px w głąb strefy bezpiecznej, nigdy pod
 * krawędź ekranu) i ten sam cień — co do piksela.
 * Trzy zakładki (Panel / Kalendarz / Ustawienia) w siatce `grid-cols-3`
 * dostają proporcjonalnie więcej szerokości, ale wysokość i pozycja pionowa
 * są identyczne jak w pasku trenera.
 *
 * Aktywna zakładka dostaje tonalną pigułkę `.nav-glass-active` obejmującą
 * razem ikonę i podpis (wcześniej tylko kółko wokół ikony) i zielony podpis.
 */
export function RodzicBottomNav() {
  const pathname = usePathname();

  const aktywny = (href: string) =>
    pathname === href || (href !== '/rodzic' && pathname.startsWith(`${href}/`));

  // Podświetlenie zapala się na `pointerdown` (natychmiast po dotknięciu),
  // a nie dopiero po wyrenderowaniu nowego ekranu — tak samo jak w pasku
  // trenera. Stan (`pendingHref`) i bezpiecznik 4 s żyją we wspólnym hooku
  // `useOptymistycznyWybor`, więc oba paski działają identycznie.
  const { optymistyczna, ustawPending } = useOptymistycznyWybor(pathname);
  const czyAktywna = (href: string) => (optymistyczna ? optymistyczna === href : aktywny(href));

  return (
    <nav
      aria-label="Nawigacja rodzica (dolna)"
      // Ramka kapsuły (`p-1.5`) też należy do najbliższej zakładki — bez tego
      // 6 px wokół siatki było martwą strefą.
      onPointerDown={(zdarzenie) => ramkaKapsulyPointerDown(zdarzenie, ustawPending)}
      onClick={trafienieWRamkeKapsuly}
      className="fixed inset-x-3 bottom-[var(--nav-bottom)] z-40 mx-auto max-w-md rounded-full nav-glass-pill p-1.5 md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-3 items-center gap-0.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = czyAktywna(item.href);
          return (
            <li key={item.href} className="flex min-w-0">
              <Link
                href={item.href}
                prefetch={true}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                data-zakladka-kapsuly=""
                data-href={item.href}
                onPointerDown={() => ustawPending(item.href)}
                className={`flex h-full min-h-[48px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-[10px] font-semibold leading-none transition-colors transition-transform active:scale-[0.96] ${
                  isActive
                    ? 'nav-glass-active text-ok'
                    : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                {/* Ikona w `div`, nie w `span` — jedynym `span` w linku zostaje
                    etykieta. Pigułkę `.nav-glass-active` nosi cały link
                    (ikona + podpis), jak w pasku trenera. */}
                <div
                  aria-hidden="true"
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center"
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
