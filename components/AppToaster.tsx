'use client';

import { Toaster } from 'sonner';
import { useTheme } from 'next-themes';

/**
 * Sonner nie zna naszych tokenów CSS, więc podajemy mu rozstrzygnięty
 * motyw (jasny/ciemny). Dzięki temu toasty nie są jedynym jasnym
 * elementem na ciemnym ekranie (i odwrotnie).
 *
 * Przed hydratacją `resolvedTheme` jest undefined — wtedy renderujemy
 * wariant ciemny, czyli domyślny wygląd aplikacji (SSR i klient się zgadzają).
 */
export function AppToaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      position="top-center"
      richColors
      theme={resolvedTheme === 'light' ? 'light' : 'dark'}
    />
  );
}
