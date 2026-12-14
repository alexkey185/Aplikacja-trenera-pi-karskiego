import { cookies, headers } from 'next/headers';
import {
  COOKIE_URZADZENIA,
  czyPlatformaMobilna,
  wykryjPlatforme,
  type Platforma,
  type PlatformaMobilna,
} from './platforma';

/** `desktop | android | ios` — trzy warianty zamiast dawnego `mobile`. */
export type Device = Platforma;
export type DeviceMobilny = PlatformaMobilna;

const ZNANE_URZADZENIA: readonly Device[] = ['desktop', 'android', 'ios'];

export { COOKIE_URZADZENIA, czyPlatformaMobilna };

/**
 * Czyta platformę z cookie (ustawionego w `proxy.ts`).
 * Fallback: parsuje User-Agent, jeśli cookie brak albo zostało stare `mobile`
 * z poprzedniej wersji (proxy i tak nadpisze je przy najbliższym żądaniu).
 * Używaj w Server Components / page.tsx.
 */
export async function getDevice(): Promise<Device> {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(COOKIE_URZADZENIA)?.value;
  if (fromCookie && (ZNANE_URZADZENIA as readonly string[]).includes(fromCookie)) {
    return fromCookie as Device;
  }

  const h = await headers();
  return wykryjPlatforme(h.get('user-agent') ?? '');
}