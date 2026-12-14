'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Monitor, Moon, Sun } from 'lucide-react';

const OPCJE = [
  { value: 'system', label: 'Systemowy', opis: 'Jak w telefonie', icon: Monitor },
  { value: 'light', label: 'Jasny', opis: 'Domyślny · czytelny w słońcu', icon: Sun },
  { value: 'dark', label: 'Ciemny', opis: 'Wygodniejszy wieczorem', icon: Moon },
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
 *
 * To JEDYNE miejsce zmiany motywu w aplikacji — w górnym pasku (TopBar) nie ma
 * ikony, bo domyślnie działa jasny motyw, a dwa wejścia do jednego ustawienia
 * mylą (ikona pokazywałaby tryb „następny”, nie bieżący).
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const zmontowane = useSyncExternalStore(
    subskrybujNic,
    () => true,
    () => false
  );

  // Przed hydratacją nie zaznaczamy żadnej opcji — nie znamy wyboru.
  const aktywny = zmontowane ? theme ?? 'light' : null;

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
