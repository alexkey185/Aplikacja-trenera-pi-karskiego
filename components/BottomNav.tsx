'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Calendar, Users, BarChart3, Settings, Trophy, Shield
} from 'lucide-react';

const ITEMS = {
  dashboard: { href: '/dashboard', label: 'Pulpit', icon: LayoutDashboard },
  teams: { href: '/druzyny', label: 'Drużyny', icon: Shield },
  squad: { href: '/kadra', label: 'Kadra', icon: Users },
  calendar: { href: '/kalendarz', label: 'Kalendarz', icon: Calendar },
  season: { href: '/sezon', label: 'Sezon', icon: Trophy },
  stats: { href: '/statystyki', label: 'Statystyki', icon: BarChart3 },
  settings: { href: '/ustawienia', label: 'Ustawienia', icon: Settings },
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
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <>
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 z-30 flex-col bg-[#0f172a] border-r border-[#1e293b]">
        
        {/* ZMIANA: Zmieniono py-10 na pt-4 pb-8 (przesunięcie logo wyżej) */}
        <div className="px-6 pt-6 pb-8">
          <Link href="/dashboard" className="flex items-center group w-max">
            <span className="text-5xl font-black text-white tracking-tighter">
              talent<span className="text-green-500">.</span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 px-2">
                {group.title}
              </h3>
              <nav className="flex flex-col gap-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-green-500/10 text-green-400'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-green-400' : 'text-slate-500'}`} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </aside>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0f172a] border-t border-[#1e293b] pb-[env(safe-area-inset-bottom)]">
        <ul className="grid grid-cols-6 list-none m-0 p-0">
          {[
            ITEMS.dashboard,
            ITEMS.squad,
            ITEMS.calendar,
            ITEMS.stats,
            ITEMS.teams,
            ITEMS.settings,
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1 py-3 text-[10px] font-semibold transition-colors ${
                    active ? 'text-green-400' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}