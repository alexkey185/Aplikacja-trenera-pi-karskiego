'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, Calendar, Users, BarChart3, Settings, Trophy, Shield
} from 'lucide-react';
import { czyPozycjaAktywna } from '@/lib/nawigacja';

/**
 * Dane zalogowanego użytkownika i jego rola w AKTYWNEJ drużynie.
 *
 * Przychodzą z `app/(app)/layout.tsx` (te same zapytania, które layout już
 * wykonuje: `getAuthUser()` + `getActiveDruzyna()`), więc karta w pasku
 * bocznym nie dokłada ani jednej rundy do Supabase.
 */
export type UzytkownikNawigacji = {
  imie: string;
  nazwisko: string;
  email: string | null;
  rola: 'admin' | 'trener' | 'rodzic' | null;
};

const ITEMS = {
  dashboard: { href: '/dashboard', label: 'Pulpit', short: 'Pulpit', icon: LayoutDashboard },
  teams: { href: '/druzyny', label: 'Drużyny', short: 'Drużyny', icon: Shield },
  squad: { href: '/kadra', label: 'Kadra', short: 'Kadra', icon: Users },
  calendar: { href: '/kalendarz', label: 'Kalendarz', short: 'Plan', icon: Calendar },
  season: { href: '/sezon', label: 'Sezon', short: 'Sezon', icon: Trophy },
  stats: { href: '/statystyki', label: 'Dane', short: 'Dane', icon: BarChart3 },
  settings: { href: '/ustawienia', label: 'Ustawienia', short: 'Opcje', icon: Settings },
};

/**
 * Etykieta roli w aktywnej drużynie. Właściciel drużyny jest zawsze adminem
 * (`resolveDruzynaRola`), więc `admin` pokazujemy jako „Kierownik”.
 */
function etykietaRoli(rola: UzytkownikNawigacji['rola']): string | null {
  if (rola === 'admin') return 'Kierownik';
  if (rola === 'trener') return 'Trener';
  if (rola === 'rodzic') return 'Rodzic';
  return null;
}

function inicjalyUzytkownika(imie: string, nazwisko: string, email: string | null): string {
  const pierwsze = imie.trim().charAt(0);
  const drugie = nazwisko.trim().charAt(0);
  const zNazwiska = `${pierwsze}${drugie}`.toUpperCase();
  if (zNazwiska) return zNazwiska;
  return (email?.trim().charAt(0) ?? '?').toUpperCase();
}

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

export function BottomNav({ uzytkownik = null }: { uzytkownik?: UzytkownikNawigacji | null }) {
  const pathname = usePathname();
  const rola = etykietaRoli(uzytkownik?.rola ?? null);
  const pelneImie = [uzytkownik?.imie, uzytkownik?.nazwisko]
    .map((czesc) => czesc?.trim())
    .filter(Boolean)
    .join(' ');
  const nazwaUzytkownika = pelneImie || uzytkownik?.email || 'Użytkownik';
  const inicjaly = inicjalyUzytkownika(
    uzytkownik?.imie ?? '',
    uzytkownik?.nazwisko ?? '',
    uzytkownik?.email ?? null,
  );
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

        {/* Karta zalogowanego użytkownika — na samym dole paska bocznego,
            nad dolną krawędzią. Prowadzi do `/ustawienia` (profil), pokazuje
            awatar z inicjałami, imię i nazwisko, e-mail oraz plakietkę roli
            w AKTYWNEJ drużynie (Kierownik / Trener). Rola przychodzi z layoutu,
            więc po przełączeniu drużyny w `TopBar` (`router.refresh()`) zmienia
            się razem z całym layoutem — bez dodatkowych zapytań do bazy. */}
        <div className="mt-auto border-t border-surface-2 p-3">
          <Link
            href="/ustawienia"
            aria-label={`Profil: ${nazwaUzytkownika}${rola ? ` — ${rola}` : ''}`}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-2.5 transition-colors hover:bg-surface-2"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-500/15 text-xs font-bold text-ok"
            >
              {inicjaly}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium leading-tight text-fg">
                {nazwaUzytkownika}
              </span>
              {uzytkownik?.email && (
                <span className="block truncate text-xs leading-tight text-fg-muted">
                  {uzytkownik.email}
                </span>
              )}
              {rola && (
                <span className="mt-1 inline-flex items-center rounded-full border border-green-400/30 bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold leading-none text-ok">
                  {rola}
                </span>
              )}
            </span>
          </Link>
        </div>
      </aside>

      {/* Dolna nawigacja dokowana do dolnej krawędzi ekranu: pełna szerokość,
          górna linia `border-line` i rozmyte tło, które dochodzi do samego
          dołu iPhone'a pod Home Indicatorem (tło pod paskiem = tło paska, nie
          prześwit treści). Pływająca kapsuła z marginesem i zaokrągleniem
          wyglądała na Androidzie jak urwany pasek — pod nią prześwitywał
          scrollowany ekran. `pb-[var(--safe-bottom)]` to ten sam
          `env(safe-area-inset-bottom, 0px)` co w `app/globals.css` (i w
          `RodzicBottomNav`), więc przyciski siedzą nad Home Indicatorem,
          a tło dochodzi do krawędzi.
          `touch-manipulation` zdejmuje z linków podwójne tapnięcie do zoomu
          i opóźnienie ~300 ms, które na iOS zjadało pierwszy dotyk. */}
      <nav
        aria-label="Nawigacja (dolna)"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-1/95 pb-[var(--safe-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="m-0 grid list-none grid-cols-5 items-center px-1.5 py-0.5">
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
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  onPointerDown={() => wybierz(item.href)}
                  className={`flex min-h-[48px] touch-manipulation select-none flex-col items-center justify-center gap-0.5 px-0.5 py-0.5 text-[11px] font-semibold leading-none transition-colors ${
                    active ? 'text-ok' : 'text-fg-muted hover:text-fg active:text-fg'
                  }`}
                >
                  {/* Poświata siedzi tylko wokół ikony (`h-7 w-7`), a nie na
                      całej kolumnie — aktywna zakładka nie ma już klocka tła.
                      Ikona jest w `div`, żeby etykieta została jedynym
                      `span` w linku (testy i czytniki widzą treść podpisu). */}
                  <div
                    aria-hidden="true"
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                      active ? 'bg-ok/15' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5 flex-shrink-0" strokeWidth={active ? 2.4 : 2} />
                  </div>
                  {/* Kompaktowe etykiety (Plan / Dane / Opcje) mieszczą się
                      w pięciu kolumnach przy 360 px nawet z powiększonym
                      tekstem. Pełna nazwa zostaje w `aria-label`, więc
                      czytnik ekranu nadal mówi „Kalendarz”, „Dane”,
                      „Ustawienia”. */}
                  <span className="whitespace-nowrap">{item.short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}