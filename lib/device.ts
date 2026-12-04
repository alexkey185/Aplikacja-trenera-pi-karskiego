import { cookies, headers } from 'next/headers';

export type Device = 'mobile' | 'desktop';

/**
 * Czyta device z cookie (ustawionego w middleware proxy.ts).
 * Fallback: parsuje User-Agent, jeśli cookie brak.
 * Używaj w Server Components / page.tsx.
 */
export async function getDevice(): Promise<Device> {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get('device')?.value;
  if (fromCookie === 'mobile' || fromCookie === 'desktop') {
    return fromCookie;
  }

  const h = await headers();
  const ua = h.get('user-agent') ?? '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
  return isMobile ? 'mobile' : 'desktop';
}