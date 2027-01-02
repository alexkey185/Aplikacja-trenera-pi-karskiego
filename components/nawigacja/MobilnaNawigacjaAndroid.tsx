import Link from 'next/link';
import { useRef } from 'react';
import { MOBILNE_POZYCJE, type WlasciwosciNawigacjiMobilnej } from './dane';
import { ramkaKapsulyPointerDown, trafienieWRamkeKapsuly } from './kapsula';
import { PozycjaWiecej } from './PozycjaWiecej';
import { usePrefetchTrasy } from './uzycie-prefetch';

/**
 * Pływająca kapsuła nawigacji — wariant ANDROID.
 *
 * Poprawki dotyczące wyłącznie Androida zmieniaj tutaj; iPhone ma osobny plik
 * `MobilnaNawigacjaIos.tsx`.
 *
 * Kapsuła to szklana pigułka („liquid / frosted glass pill”): cała materia
 * szkła — tło, krawędź, refleksy i cień — żyje w `app/globals.css` w klasie
 * `.nav-glass-pill`, więc w komponencie nie ma ani jednego literalnego koloru.
 * Jedyne `backdrop-filter: blur(20px) saturate(180%)` siedzi na tej zewnętrznej
 * kapsule; aktywna zakładka dostaje tonalną pigułkę `.nav-glass-active` (bez
 * drugiego rozmycia), obejmującą razem ikonę i podpis.
 *
 * Dół kapsuły to `bottom-[var(--nav-bottom)]` — token z `globals.css` równy
 * `max(0px, calc(var(--safe-bottom) - 0.75rem))`: pasek schodzi 12 px w głąb
 * strefy bezpiecznej (na iPhonie 34 px → 22 px od krawędzi, wciąż nad Home
 * Indicatorem), a na Androidzie i desktopie z insetem 0 zostaje przy samej
 * krawędzi ekranu. `p-1.5` (6 px) + 48 px celu + 1 px ramki daje te same
 * 62 px wysokości co dotychczas — pasek nie urósł ani o piksel.
 *
 * Cztery zakładki i przycisk „Więcej” mają min. 48 px wysokości (cel dotyku
 * powyżej 44×44 px) i podpisy bez ucinania na 360 px. Pełna nazwa zostaje
 * w `aria-label`, a na ekranie widać krótką (`Plan`, `Dane`, `Więcej`).
 * „Więcej” otwiera arkusz z Sezonem, Drużynami i Ustawieniami
 * (`PozycjaWiecej`), a kierownik ma tam jeszcze Klub — te sekcje nie mieszczą
 * się w kapsule bez ścinania podpisów.
 */
export function MobilnaNawigacjaAndroid({
  aktywnaPozycja,
  wybierz,
  pokazKlub,
}: WlasciwosciNawigacjiMobilnej) {
  // Arkusz „Więcej” (portal do `document.body`) zapisuje tutaj swoją funkcję
  // zamykającą. Dzięki temu tapnięcie Pulpitu, Kadry, Planu albo Danych
  // zamyka arkusz JAWNIE (nie przez negację stanu i nie tylko przez zmianę
  // ścieżki) — inaczej po powrocie na trasę, na której menu było otwarte,
  // arkusz „przypominał się” razem z nią („Więcej → Sezon → Pulpit”).
  const zamknijArkuszRef = useRef<(() => void) | null>(null);
  // `prefetch={false}` na zakładkach + prefetch po dotknięciu/najechaniu:
  // automatyczny prefetch kapsuły (w DOM także na desktopie, ukrytej przez
  // `md:hidden`) dublował salwę paska bocznego. Patrz `uzycie-prefetch.ts`.
  const prefetchujTrase = usePrefetchTrasy();

  return (
    <nav
      aria-label="Nawigacja (dolna)"
      data-platforma="android"
      // Ramka kapsuły (`p-1.5`) też należy do najbliższej zakładki — inaczej
      // 6 px wokół siatki było martwą strefą i tap w nią „nie robił nic”.
      onPointerDown={(zdarzenie) => ramkaKapsulyPointerDown(zdarzenie, wybierz)}
      onClick={trafienieWRamkeKapsuly}
      className="fixed inset-x-3 bottom-[var(--nav-bottom)] z-40 mx-auto max-w-md rounded-full nav-glass-pill p-1.5 md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-5 items-center gap-0.5">
        {MOBILNE_POZYCJE.map((item) => {
          const Icon = item.icon;
          const active = aktywnaPozycja(item.href);
          return (
            <li key={item.href} className="flex min-w-0">
              <Link
                href={item.href}
                prefetch={false}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                data-zakladka-kapsuly=""
                data-href={item.href}
                onPointerEnter={() => prefetchujTrase(item.href)}
                onFocus={() => prefetchujTrase(item.href)}
                onPointerDown={() => {
                  // Prefetch startuje dopiero tutaj — razem z optymistyczną
                  // pigułką (`pendingHref`), a nie przy wejściu w viewport.
                  prefetchujTrase(item.href);
                  // Główna zakładka jawnie domyka arkusz „Więcej”, a dopiero
                  // potem zapala optymistyczną pigułkę (`pendingHref`).
                  zamknijArkuszRef.current?.();
                  wybierz(item.href);
                }}
                className={`flex h-full min-h-[48px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-[10px] font-semibold leading-none transition-colors transition-transform active:scale-[0.96] ${
                  active
                    ? 'nav-glass-active text-ok'
                    : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                {/* Ikona siedzi w `div`, a nie w `span`, żeby etykieta pozostała
                    jedynym `span` w linku (testy i czytniki czytają ją wprost).
                    Pigułkę `.nav-glass-active` nosi cały link, więc obejmuje
                    razem ikonę i podpis — nie ma już osobnego kółka wokół ikony. */}
                <div
                  aria-hidden="true"
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center"
                >
                  <Icon
                    className="h-[18px] w-[18px] flex-shrink-0"
                    strokeWidth={active ? 2.4 : 2}
                  />
                </div>
                <span className="whitespace-nowrap">{item.short}</span>
              </Link>
            </li>
          );
        })}
        <PozycjaWiecej
          aktywnaPozycja={aktywnaPozycja}
          wybierz={wybierz}
          pokazKlub={pokazKlub}
          zamknijArkuszRef={zamknijArkuszRef}
        />
      </ul>
    </nav>
  );
}
