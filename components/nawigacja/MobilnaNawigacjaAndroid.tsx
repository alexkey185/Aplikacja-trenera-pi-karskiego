import Link from 'next/link';
import { MOBILNE_POZYCJE, type WlasciwosciNawigacjiMobilnej } from './dane';

/**
 * Pływająca kapsuła nawigacji — wariant ANDROID.
 *
 * Poprawki dotyczące wyłącznie Androida zmieniaj tutaj; iPhone ma osobny plik
 * `MobilnaNawigacjaIos.tsx`. Na Androidzie `env(safe-area-inset-bottom)`
 * zwykle wynosi 0 px (brak Home Indicatora), więc dolny odstęp trzyma minimum
 * `0.5rem` (8 px), a na urządzeniach z gestami respektuje safe area.
 *
 * Kapsuła jest odklejona od krawędzi ekranu (`inset-x-4` + `max-w-md mx-auto`),
 * półprzezroczysta z rozmyciem daje efekt szkła, a `rounded-full` nadaje pełne
 * zaokrąglenie. `touch-manipulation` zdejmuje podwójne tapnięcie do zoomu
 * i opóźnienie ~300 ms. `md:hidden` chowa ją na desktopie, gdzie działa sidebar.
 *
 * Wariant Android jest kompaktowy: pozycja ma `min-h-[46px]` (pełny cel
 * dotyku), kontener `p-1`, ikonę 18 px i etykietę 10 px. Dzięki temu pasek
 * nie wisi wysoko nad dolną krawędzią ekranu.
 */
export function MobilnaNawigacjaAndroid({
  aktywnaPozycja,
  wybierz,
}: WlasciwosciNawigacjiMobilnej) {
  return (
    <nav
      aria-label="Nawigacja (dolna)"
      data-platforma="android"
      className="fixed inset-x-4 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full border border-line bg-surface-1/85 p-1 shadow-lg shadow-shadow/10 backdrop-blur-md md:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-5 items-center gap-0.5">
        {MOBILNE_POZYCJE.map((item) => {
          const Icon = item.icon;
          const active = aktywnaPozycja(item.href);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onPointerDown={() => wybierz(item.href)}
                className={`flex min-h-[46px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-1 text-[10px] font-medium leading-tight transition-colors ${
                  active
                    ? 'bg-ok/15 text-ok'
                    : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                {/* Ikona i podpis są bezpośrednio w linku, a aktywna zakładka
                    dostaje własną wewnętrzną pigułkę tła. Dzięki temu `span`
                    z etykietą pozostaje jedynym `span` w linku. */}
                <Icon
                  aria-hidden="true"
                  className="h-[18px] w-[18px] flex-shrink-0"
                  strokeWidth={active ? 2.4 : 2}
                />
                {/* Kompaktowe etykiety (Plan / Dane / Opcje) mieszczą się
                    w pięciu kolumnach przy 360 px nawet z powiększonym
                    tekstem. Pełna nazwa zostaje w `aria-label`. */}
                <span className="whitespace-nowrap">{item.short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
