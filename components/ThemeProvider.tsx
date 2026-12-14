'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

/**
 * Motyw aplikacji: system / jasny / ciemny.
 *
 * next-themes dokłada klasę `light` albo `dark` na <html>, a palety
 * obu motywów żyją w app/globals.css (patrz sekcja TOKENY MOTYWU).
 * Domyślnie nowi użytkownicy i urządzenia bez zapisanego wyboru dostają
 * motyw `light` (`defaultTheme="light"`). Tryb systemowy nadal jest dostępny
 * w kafelkach Ustawień → Wygląd (`enableSystem`).
 *
 * Wybór użytkownika trzymamy w localStorage pod kluczem `talent-theme`
 * — ten sam klucz czyta skrypt anty-FOUC w app/layout.tsx, więc nie ma
 * mignięcia złego motywu przy pierwszym renderze.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      storageKey="talent-theme"
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
