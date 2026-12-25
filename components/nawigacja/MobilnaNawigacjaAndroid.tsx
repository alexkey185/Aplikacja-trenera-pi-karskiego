import Link from 'next/link';
import { MOBILNE_POZYCJE, type WlasciwosciNawigacjiMobilnej } from './dane';
import { PozycjaWiecej } from './PozycjaWiecej';

/**
 * Pływająca kapsuła nawigacji — wariant ANDROID.
 *
 * Poprawki dotyczące wyłącznie Androida zmieniaj tutaj; iPhone ma osobny plik
 * `MobilnaNawigacjaIos.tsx`. Kapsuła ma 12 px marginesu bocznego (`mx-3`),
 * pełne zaokrąglenie, szkło (`bg-surface-1/80` + `backdrop-blur-md`), ramkę
 * `border-line` i cień. Dół leży przy samej krawędzi ekranu (`bottom-0`) —
 * bez offsetu na safe area, żeby pasek nie unosił się nad Home Indicatorem.
 * Ikony i podpisy zostają w środku 48-pikselowego celu, więc Home Indicator
 * nie zasłania treści.
 *
 * Cztery zakładki i przycisk „Więcej” mają min. 48 px wysokości (cel dotyku
 * powyżej 44×44 px). Aktywna pozycja dostaje zieloną poświatę wokół ikony
 * i zielony podpis; pełna nazwa zostaje w `aria-label`, a na ekranie widać
 * krótką (`Plan`, `Dane`, `Więcej`). „Więcej” otwiera arkusz z Sezonem,
 * Drużynami i Ustawieniami (`PozycjaWiecej`), a kierownik ma tam jeszcze Klub —
 * te sekcje nie mieszczą się w kapsule bez ścinania podpisów.
 */
export function MobilnaNawigacjaAndroid({
  aktywnaPozycja,
  wybierz,
  pokazKlub,
}: WlasciwosciNawigacjiMobilnej) {
  return (
    <nav
      aria-label="Nawigacja (dolna)"
      data-platforma="android"
      className="fixed inset-x-0 bottom-0 z-40 mx-3 rounded-full border border-line bg-surface-1/80 p-1.5 shadow-xl shadow-shadow/20 backdrop-blur-md md:hidden"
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
                className={`flex min-h-[48px] w-full touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-[10px] font-semibold leading-none transition-colors ${
                  active
                    ? 'text-ok'
                    : 'text-fg-muted hover:text-fg active:text-fg'
                }`}
              >
                {/* Ikona siedzi w `div`, a nie w `span`, żeby etykieta pozostała
                    jedynym `span` w linku (testy i czytniki czytają ją wprost). */}
                <div
                  aria-hidden="true"
                  className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition-colors ${
                    active
                      ? 'bg-ok/15 shadow-[0_0_14px_var(--color-ok-glow)] ring-1 ring-ok/30'
                      : ''
                  }`}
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
        />
      </ul>
    </nav>
  );
}
