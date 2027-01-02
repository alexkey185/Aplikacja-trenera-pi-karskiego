'use client';

import Link from 'next/link';
import type { Platforma } from '@/lib/platforma';
import {
  NAV_GROUPS,
  etykietaRoli,
  inicjalyUzytkownika,
  type UzytkownikNawigacji,
} from './nawigacja/dane';
import { useNawigacja } from './nawigacja/uzycie-nawigacji';
import { usePrefetchTrasy } from './nawigacja/uzycie-prefetch';
import { MobilnaNawigacjaAndroid } from './nawigacja/MobilnaNawigacjaAndroid';
import { MobilnaNawigacjaIos } from './nawigacja/MobilnaNawigacjaIos';

export type { UzytkownikNawigacji };

/**
 * Nawigacja trenera: sidebar na desktopie + pływająca kapsuła na telefonie.
 *
 * Wariant mobilny jest wybierany po platformie z cookie `device` (SSR w
 * `app/(app)/layout.tsx`), a nie w CSS — Android i iOS mają osobne pliki
 * (`nawigacja/MobilnaNawigacjaAndroid.tsx` i `...Ios.tsx`), więc poprawkę
 * jednej platformy można zrobić bez ruszania drugiej. Desktop nie ma własnej
 * wersji mobilnej: gdy okno zejdzie poniżej `md`, dostaje wariant Android
 * (neutralny układ), bowiem kapsuła i tak jest wtedy `md:hidden` na szerokim
 * ekranie, a na wąskim pełni rolę zwykłej dolnej nawigacji.
 */
export function BottomNav({
  uzytkownik = null,
  platforma = 'desktop',
  pokazKlub = false,
}: {
  uzytkownik?: UzytkownikNawigacji | null;
  platforma?: Platforma;
  /**
   * Czy pokazać pozycję „Klub”. Layout `(app)` ustawia ją na podstawie
   * wszystkich drużyn użytkownika (`rola === 'admin'`), a nie tylko aktywnej —
   * kierownik drugiej drużyny ma widzieć moduł klubu także po przełączeniu
   * na rocznik, w którym jest trenerem. Domyślnie `false`: brak przypadkowego
   * linku przy braku danych.
   */
  pokazKlub?: boolean;
}) {
  const grupyNawigacji = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.href !== '/klub' || pokazKlub),
  }));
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
  // Wspólny hook dla sidebara i kapsuły mobilnej (optymistyczne podświetlenie
  // na `pointerdown` + aliasy sekcji z `lib/nawigacja`).
  const { aktywnaPozycja, wybierz } = useNawigacja();
  // Prefetch dopiero po sygnale intencji — patrz `uzycie-prefetch.ts`.
  // `prefetch={false}` na linkach paska zdejmuje salwę ~16 wywołań funkcji,
  // którą produkcja płaciła w pierwszej sekundzie po wejściu na `/dashboard`.
  const prefetchujTrase = usePrefetchTrasy();

  return (
    <>
      <aside className="hidden md:flex fixed left-0 top-0 bottom-0 w-64 z-30 flex-col bg-surface-1 border-r border-surface-2">
        
        {/* ZMIANA: Zmieniono py-10 na pt-4 pb-8 (przesunięcie logo wyżej) */}
        <div className="px-6 pt-6 pb-8">
          <Link
            href="/dashboard"
            prefetch={false}
            onPointerEnter={() => prefetchujTrase('/dashboard')}
            onPointerDown={() => prefetchujTrase('/dashboard')}
            onFocus={() => prefetchujTrase('/dashboard')}
            className="flex items-center group w-max"
          >
            <span className="text-5xl font-black text-fg tracking-tighter">
              talent<span className="text-ok">.</span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-6">
          {grupyNawigacji.map((group) => (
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
                      prefetch={false}
                      onPointerEnter={() => prefetchujTrase(item.href)}
                      onPointerDown={() => {
                        prefetchujTrase(item.href);
                        wybierz(item.href);
                      }}
                      onFocus={() => prefetchujTrase(item.href)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors transition-transform active:scale-[0.98] ${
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
            prefetch={false}
            onPointerEnter={() => prefetchujTrase('/ustawienia')}
            onPointerDown={() => prefetchujTrase('/ustawienia')}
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

      {/* Pływająca kapsuła nawigacji — wariant zależy od platformy wykrytej
          w `proxy.ts` (cookie `device`). Android i iOS mają osobne pliki
          w `./nawigacja/`, żeby poprawki safe-area/geometrii nie musiały
          dotykać obu platform naraz. Desktop (wąskie okno) dostaje wariant
          Android jako neutralny układ poniżej `md`. */}
      {platforma === 'ios' ? (
        <MobilnaNawigacjaIos
          aktywnaPozycja={aktywnaPozycja}
          wybierz={wybierz}
          pokazKlub={pokazKlub}
        />
      ) : (
        <MobilnaNawigacjaAndroid
          aktywnaPozycja={aktywnaPozycja}
          wybierz={wybierz}
          pokazKlub={pokazKlub}
        />
      )}
    </>
  );
}