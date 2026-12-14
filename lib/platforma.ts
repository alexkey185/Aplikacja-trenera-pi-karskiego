/**
 * Rozpoznanie platformy po User-Agencie — jedno źródło dla SSR (`proxy.ts`,
 * `lib/device.ts`) i UI (`lib/instalacja.ts`, karty instalacji PWA).
 *
 * Trzy warianty zamiast `mobile`/`desktop`: telefon na Androidzie i iPhone
 * mają osobne widoki (pulpit + dolna nawigacja), żeby poprawkę jednej
 * platformy dało się zrobić bez ruszania drugiej. Desktop zostaje trzecią
 * wartością, tak jak dotychczas.
 *
 * Moduł jest czysty (bez `window` i Next.js), więc testuje się w Node.
 */

export type Platforma = 'desktop' | 'android' | 'ios';
export type PlatformaMobilna = 'android' | 'ios';

/** Nazwa cookie, z którego Server Components czytają wykrytą platformę. */
export const COOKIE_URZADZENIA = 'device';

/**
 * iPadOS 13+ podaje się za macOS, więc sam `Macintosh` nie wystarcza — na
 * kliencie odróżnia go dopiero liczba punktów dotyku (`maxTouchPoints > 1`).
 * Na serwerze (User-Agent bez tej flagi) nowy iPad wyjdzie jako desktop,
 * tak samo jak przed podziałem platform.
 */
export function wykryjPlatforme(userAgent: string, maxTouchPoints = 0): Platforma {
  if (/iPad|iPhone|iPod/.test(userAgent)) return 'ios';
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Android|Windows Phone/i.test(userAgent)) return 'android';
  // Inne mobilne UA bez nazwy systemu (np. starsze Windows Phone / Opera Mini)
  // zostają na wariancie Android, żeby nie wracały do układu desktopowego.
  if (/Mobile/i.test(userAgent)) return 'android';
  return 'desktop';
}

export function czyPlatformaMobilna(platforma: Platforma): platforma is PlatformaMobilna {
  return platforma === 'android' || platforma === 'ios';
}
