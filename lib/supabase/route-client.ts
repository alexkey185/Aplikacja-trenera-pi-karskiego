import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Klient Supabase dla Route Handlerów, który ciasteczka sesji zapisuje na
 * **tej samej** odpowiedzi, którą handler zwraca.
 *
 * `lib/supabase/server.ts` pisze przez `cookies()` z `next/headers` — w Route
 * Handlerze działa to dopiero, gdy Next scali oczekujące mutacje z odpowiedzią.
 * Przy OAuth callback odpowiedź (`NextResponse.redirect`) powstaje dopiero po
 * `exchangeCodeForSession()`, więc pewniej jest zebrać `Set-Cookie` tutaj
 * i nałożyć je na konkretny obiekt odpowiedzi. Nagłówki cache z @supabase/ssr
 * (`Cache-Control: private, no-store`, …) też muszą trafić na tę odpowiedź,
 * inaczej CDN mógłby podać cudzą sesję.
 *
 * Klient pamięta też świeże ciasteczka w lokalnym „słoiku”: dzięki temu
 * kolejne wywołania na tym samym kliencie (`getUser()`, zapis zgody RODO)
 * widzą sesję zapisaną przez `exchangeCodeForSession()`.
 */
export function utworzKlientaTrasy(request: NextRequest) {
  let biezace = request.cookies
    .getAll()
    .map(({ name, value }) => ({ name, value }));
  const doZapisu: { name: string; value: string; options: CookieOptions }[] = [];
  const naglowki: Record<string, string> = {};

  const klient = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return biezace;
        },
        setAll(
          ciasteczka: { name: string; value: string; options: CookieOptions }[],
          headers: Record<string, string>,
        ) {
          for (const ciasteczko of ciasteczka) {
            doZapisu.push(ciasteczko);
            biezace = biezace.filter((c) => c.name !== ciasteczko.name);
            if (ciasteczko.value) {
              biezace.push({
                name: ciasteczko.name,
                value: ciasteczko.value,
              });
            }
          }
          Object.assign(naglowki, headers);
        },
      },
    },
  );

  /** Nakłada zebrane ciasteczka i nagłówki na konkretną odpowiedź. */
  function zapiszNaOdpowiedzi(odpowiedz: NextResponse): void {
    for (const { name, value, options } of doZapisu) {
      odpowiedz.cookies.set(name, value, options);
    }
    for (const [klucz, wartosc] of Object.entries(naglowki)) {
      odpowiedz.headers.set(klucz, wartosc);
    }
  }

  return { klient, zapiszNaOdpowiedzi } as const;
}
