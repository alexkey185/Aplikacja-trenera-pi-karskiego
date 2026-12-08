'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';

const OPCJE = [
  { value: 'system', label: 'Systemowy', opis: 'Jak w telefonie', icon: Monitor },
  { value: 'light', label: 'Jasny', opis: 'Czytelniejszy w słońcu', icon: Sun },
  { value: 'dark', label: 'Ciemny', opis: 'Domyślny wygląd', icon: Moon },
] as const;

// next-themes trzyma wybór w localStorage, więc serwer nie zna motywu
// użytkownika. Ten subskrybent nic nie robi — służy tylko jako znacznik
// „jesteśmy już po hydratacji”, dzięki czemu pierwszy render klienta
// zgadza się z HTML-em z serwera (bez hydration mismatch i bez setState
// w useEffect).
const subskrybujNic = () => () => {};

/**
 * Przełącznik motywu (system / jasny / ciemny).
 * Wybrany wariant zapisuje next-themes (klucz `talent-theme`).
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const zmontowane = useSyncExternalStore(
    subskrybujNic,
    () => true,
    () => false
  );

  // Przed hydratacją nie zaznaczamy żadnej opcji — nie znamy wyboru.
  const aktywny = zmontowane ? theme ?? 'system' : null;

  return (
    <div
      role="radiogroup"
      aria-label="Motyw aplikacji"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {OPCJE.map((opcja) => {
        const Icon = opcja.icon;
        const isActive = aktywny === opcja.value;

        return (
          <button
            key={opcja.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            data-testid={`theme-option-${opcja.value}`}
            onClick={() => setTheme(opcja.value)}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
              isActive
                ? 'border-ok/50 bg-green-500/10 text-ok'
                : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
            }`}
          >
            <Icon className="w-5 h-5 flex-shrink-0" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{opcja.label}</span>
              <span className="block text-xs text-fg-muted">{opcja.opis}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Kolejność, w jakiej jedno kliknięcie przełącza motyw. */
const KOLEJNE = ['system', 'light', 'dark'] as const;
type WyborMotywu = (typeof KOLEJNE)[number];

const ETYKIETA_NASTEPNEGO: Record<WyborMotywu, string> = {
  system: 'systemowy',
  light: 'jasny',
  dark: 'ciemny',
};

/**
 * Kompaktowy przełącznik motywu — jedna ikona w górnym pasku (TopBar).
 *
 * Na telefonie nie ma miejsca na trzy kafelki z `/ustawienia`, więc ten
 * wariant cyklicznie przełącza system → jasny → ciemny. Ikona pokazuje
 * AKTUALNY WYBÓR (a nie motyw wynikowy), bo po „systemowym” użytkownik musi
 * wiedzieć, że nadal może wybrać jasny albo ciemny.
 *
 * Przed hydratacją nie znamy zapisanego wyboru (next-themes czyta localStorage),
 * więc serwer i pierwszy render klienta muszą dać identyczny HTML. Dlatego
 * `zmontowane` (useSyncExternalStore z getServerSnapshot = false) blokuje nie
 * tylko opis, ale też samą ikonę — bez tego React logował hydration mismatch:
 * serwer rysował `Monitor` (system), a klient od razu `Sun` (zapasowane „jasny”).
 */
export function ThemeToggleCycle() {
  const { theme, setTheme } = useTheme();
  const zmontowane = useSyncExternalStore(
    subskrybujNic,
    () => true,
    () => false
  );

  // `theme` bywa undefined (pierwszy render) albo spoza listy — wtedy systemowy.
  // Do czasu hydratacji zawsze „systemowy”, żeby znaczniki były zgodne z serwerem.
  const wybrany: WyborMotywu =
    zmontowane && KOLEJNE.includes(theme as WyborMotywu)
      ? (theme as WyborMotywu)
      : 'system';
  const opcja = OPCJE.find((o) => o.value === wybrany) ?? OPCJE[0];
  const nastepny = KOLEJNE[(KOLEJNE.indexOf(wybrany) + 1) % KOLEJNE.length];
  const Icon = opcja.icon;

  const opis = zmontowane
    ? `Motyw: ${opcja.label.toLowerCase()}. Kliknij, aby włączyć ${ETYKIETA_NASTEPNEGO[nastepny]}.`
    : 'Motyw aplikacji';

  return (
    <button
      type="button"
      onClick={() => setTheme(nastepny)}
      aria-label={opis}
      title={opis}
      data-testid="theme-toggle-cycle"
      className="flex h-9 w-9 items-center justify-center rounded-xl border border-surface-3 bg-surface-2 text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
