'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKI_NAWIGACJI = [
  { href: '/rodzic', label: 'Panel' },
  { href: '/rodzic/kalendarz', label: 'Kalendarz' },
  { href: '/rodzic/ustawienia', label: 'Ustawienia' },
] as const;

/**
 * Górna pigułka nawigacji rodzica (od `md`).
 *
 * Stan aktywnej zakładki musi być widoczny — wcześniej wszystkie trzy linki
 * wyglądały identycznie i tylko po URL było wiadomo, gdzie się jest. Ta sama
 * zielona pigułka (`ok-pill-bg` + `ok-pill-line`) co w dolnym pasku mobilnym,
 * plus `aria-current="page"` dla czytników ekranu.
 */
export function RodzicNawigacjaGorna() {
  const sciezka = usePathname();

  return (
    <nav
      aria-label="Nawigacja rodzica"
      className="hidden items-center gap-1 rounded-xl border border-line bg-surface-1/70 p-1 md:flex"
    >
      {LINKI_NAWIGACJI.map((link) => {
        // `Panel` (`/rodzic`) jest aktywny tylko dokładnie, pozostałe — także
        // na podstronach (np. `/rodzic/dziecko/12`).
        const aktywny =
          link.href === '/rodzic'
            ? sciezka === '/rodzic'
            : sciezka === link.href || sciezka.startsWith(`${link.href}/`);

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={aktywny ? 'page' : undefined}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              aktywny
                ? 'border border-ok-pill-line bg-ok-pill-bg text-ok-strong'
                : 'border border-transparent text-fg-soft hover:bg-surface-2 hover:text-fg'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
