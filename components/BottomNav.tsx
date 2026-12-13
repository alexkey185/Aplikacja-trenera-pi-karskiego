'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, Calendar, Users, BarChart3, Settings, Trophy, Shield
} from 'lucide-react';
import { czyPozycjaAktywna } from '@/lib/nawigacja';

const ITEMS = {
  dashboard: { href: '/dashboard', label: 'Pulpit', short: 'Pulpit', icon: LayoutDashboard },
  teams: { href: '/druzyny', label: 'Drużyny', short: 'Drużyny', icon: Shield },
  squad: { href: '/kadra', label: 'Kadra', short: 'Kadra', icon: Users },
  calendar: { href: '/kalendarz', label: 'Kalendarz', short: 'Plan', icon: Calendar },
  season: { href: '/sezon', label: 'Sezon', short: 'Sezon', icon: Trophy },
  stats: { href: '/statystyki', label: 'Statystyki', short: 'Stat.', icon: BarChart3 },
  settings: { href: '/ustawienia', label: 'Ustawienia', short: 'Opcje', icon: Settings },
};

const NAV_GROUPS = [
  {
    title: 'GŁÓWNE',
    items: [
      ITEMS.dashboard,
      ITEMS.squad,
    ],
  },
  {
    title: 'TRENING',
    items: [
      ITEMS.calendar,
      ITEMS.season,
      ITEMS.stats,
    ],
  },
  {
    title: 'KONTO',
    items: [
      ITEMS.teams,
      ITEMS.settings,
    ],
  },
];

export function BottomNav() {
  const pathname = usePathname();
  // Podświetlenie liczy `lib/nawigacja` (aliasy sekcji: karta zawodnika
  // i formularze `/zawodnicy/...` to nadal Kadra). Wcześniej porównanie
  // `startsWith` gasiło cały pasek na karcie zawodnika.
  const isActive = (href: string) => czyPozycjaAktywna(pathname, href);

  /**
   * Optymistyczne podświetlenie: pigułka zapala się już na `pointerdown`, a nie
   * po tym, jak serwer odda nowy ekran. Na telefonie pierwsze tapnięcie po
   * otwarciu PWA trafia w chwilę, gdy główny wątek jest zajęty hydratacją
   * i dociąganiem chunka trasy — trener widział wtedy „nic się nie dzieje”
   * i tapiał kilka razy. Teraz dotyk dostaje natychmiastową odpowiedź.
   *
   * Nie używamy `useEffect` do czyszczenia: stan pamięta ścieżkę, na której
   * padł wybór, więc po przejściu na nową trasę (`usePathname()`) porównanie
   * przestaje pasować i wraca podświetlenie z prawdziwej ścieżki — bez
   * dodatkowego renderu i bez ostrzeżeń react-hooks.
   */
  const [wybor, setWybor] = useState<{ href: string; sciezka: string | null } | null>(null);
  const optymistyczna = wybor && wybor.sciezka === pathname ? wybor.href : null;
  const aktywnaPozycja = (href: string) =>
    optymistyczna ? optymistyczna === href : isActive(href);
  const wybierz = (href: string) => setWybor({ href, sciezka: pathname });

  return (
    <>
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 z-30 flex-col bg-surface-1 border-r border-surface-2">
        
        {/* ZMIANA: Zmieniono py-10 na pt-4 pb-8 (przesunięcie logo wyżej) */}
        <div className="px-6 pt-6 pb-8">
          <Link href="/dashboard" className="flex items-center group w-max">
            <span className="text-5xl font-black text-fg tracking-tighter">
              talent<span className="text-ok">.</span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-[10px] font-bold text-fg-muted uppercase tracking-widest mb-2 px-2">
                {group.title}
              </h3>
              <nav className="flex flex-col gap-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = aktywnaPozycja(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onPointerDown={() => wybierz(item.href)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-green-500/10 text-ok'
                          : 'text-fg-muted hover:text-fg hover:bg-surface-2/50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-ok' : 'text-fg-muted'}`} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>

      {/* Dolna nawigacja jak w aplikacjach mobilnych (Flashscore): pasek
          „pływa” nad treścią — zaokrąglony, odsunięty od krawędzi, z cieniem
          i rozmyciem tła. Aktywna pozycja ma własne jasne tło i kolor marki,
          więc widać, gdzie jesteś, bez czytania podpisów.
          Wariant przyklejony do krawędzi z górną linią zlewał się z listą
          dnia i ucinał ostatni wiersz ekranu — dlatego inset-x-2 + bottom.
          `touch-manipulation` zdejmuje z linków podwójne tapnięcie do zoomu
          i opóźnienie ~300 ms, które na iOS zjadało pierwszy dotyk. */}
      <nav
        aria-label="Nawigacja (dolna)"
        className="fixed inset-x-2 bottom-[calc(0.5rem_+_var(--safe-bottom))] z-40 rounded-[22px] border border-line bg-surface-1/95 shadow-2xl shadow-black/50 backdrop-blur-xl md:hidden"
      >
        <ul className="m-0 grid list-none grid-cols-5 gap-1 p-1">
          {[
            ITEMS.dashboard,
            ITEMS.squad,
            ITEMS.calendar,
            ITEMS.stats,
            ITEMS.settings,
          ].map((item) => {
            const Icon = item.icon;
            const active = aktywnaPozycja(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onPointerDown={() => wybierz(item.href)}
                  className={`flex min-h-[54px] touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-[10px] font-semibold leading-tight tracking-tight transition-colors ${
                    active ? 'bg-green-500/15 text-ok' : 'text-fg-muted active:bg-surface-2'
                  }`}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" strokeWidth={active ? 2.4 : 2} />
                  {/* Kompaktowe etykiety (Plan / Stat. / Opcje) mieszczą się
                      w pięciu kolumnach przy 360 px nawet z powiększonym
                      tekstem. Pełna nazwa zostaje w `aria-label`, więc
                      czytnik ekranu nadal mówi „Kalendarz”, „Statystyki”,
                      „Ustawienia”. */}
                  <span className="max-w-full truncate">{item.short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}