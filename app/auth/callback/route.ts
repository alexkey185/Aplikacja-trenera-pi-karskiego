import { type NextRequest, NextResponse } from 'next/server';
import { ensureConsentRecord } from '@/lib/consents';
import { obsluzCallbackOAuth } from '@/lib/auth/callback-oauth';
import {
  COOKIE_ZAPROSZENIA,
  odczytajCookieZaproszenia,
} from '@/lib/auth/ciasteczko-zaproszenia';
import { utworzKlientaTrasy } from '@/lib/supabase/route-client';

/**
 * Bazowy adres odpowiedzi — tak samo jak w `/auth/confirm/verify`: na Vercelu
 * `origin` bywa wewnętrzny, więc bierzemy `x-forwarded-host`.
 */
function baza(request: NextRequest): string {
  const { origin } = new URL(request.url);
  if (process.env.NODE_ENV === 'development') return origin;

  const forwardedHost = request.headers.get('x-forwarded-host');
  return forwardedHost ? `https://${forwardedHost}` : origin;
}

/**
 * Powrót z Google OAuth (`redirectTo: /auth/callback?next=…`).
 *
 * Ciasteczka sesji zapisujemy na **tej samej** odpowiedzi, którą zwracamy
 * (`utworzKlientaTrasy`), a nie przez `cookies()` z `next/headers` — dzięki
 * temu `Set-Cookie` z `exchangeCodeForSession()` na pewno jedzie z redirectem.
 * `odpowiedz` powstaje raz, jako finalny `NextResponse.redirect(...)`, i to na
 * ten obiekt `zapiszNaOdpowiedzi()` nakłada **wszystkie** pary z `setAll`
 * (również te wygenerowane przez `getUser()` / zapis zgody). Nie tworzymy po
 * wymianie kodu drugiego `NextResponse`, które zgubiłoby ciasteczka sesji.
 * Całą logikę (brak kodu, `flow_state_not_found`, podwójny `code`, cel po
 * zalogowaniu) trzyma `obsluzCallbackOAuth()`, żeby dała się przetestować bez
 * Nexta i Supabase.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const { klient, zapiszNaOdpowiedzi } = utworzKlientaTrasy(request);

  const cel = await obsluzCallbackOAuth({
    code: searchParams.get('code'),
    next: searchParams.get('next'),
    cookieNext: odczytajCookieZaproszenia(
      request.cookies.get(COOKIE_ZAPROSZENIA)?.value,
    ),
    klient: {
      exchangeCodeForSession: (code) =>
        klient.auth.exchangeCodeForSession(code),
      getUser: () => klient.auth.getUser(),
      zapiszZgode: () => ensureConsentRecord(klient),
    },
  });

  // Jeden finalny redirect — wszystkie ciasteczka z `setAll` trafiają na ten
  // sam obiekt odpowiedzi, więc sesja nie ginie po drodze.
  const odpowiedz = NextResponse.redirect(`${baza(request)}${cel}`);
  // Każda odpowiedź callbacku — także ekran błędu i przypadek, w którym
  // Supabase nie oddało żadnego `setAll` — musi być niecache'owalna. Nagłówki
  // z `@supabase/ssr` (`Cache-Control: private, no-store`, `Pragma: no-cache`)
  // nakładamy niżej i mają pierwszeństwo nad tym domyślnym.
  odpowiedz.headers.set('Cache-Control', 'no-store');
  zapiszNaOdpowiedzi(odpowiedz);
  // Po udanym logowaniu Google kontekst zaproszenia jest już w `next` —
  // ciasteczko nie może odsyłać na nie przy kolejnym potwierdzeniu e-maila.
  // Przy błędzie ciasteczko zostaje, żeby ponowna próba wróciła na zaproszenie.
  if (!cel.startsWith('/auth/error')) {
    odpowiedz.cookies.delete(COOKIE_ZAPROSZENIA);
  }
  return odpowiedz;
}