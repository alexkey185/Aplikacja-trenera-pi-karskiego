import { type NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureConsentRecord } from '@/lib/consents';
import { potwierdzEmail } from '@/lib/auth/potwierdzenie-email';
import {
  COOKIE_ZAPROSZENIA,
  odczytajCookieZaproszenia,
} from '@/lib/auth/ciasteczko-zaproszenia';

/**
 * Konsumpcja jednorazowego tokenu z maila — **wyłącznie POST**.
 *
 * Strona `/auth/confirm` renderuje formularz; ten endpoint weryfikuje
 * `token_hash` + `type` (szablon własny Supabase) albo `code` (PKCE,
 * parytet z `/auth/callback`). Świadomie nie ma tu `GET`: automatyczny
 * skaner linków w poczcie nie może zużyć tokenu, bo nie klika przycisków.
 *
 * Przekierowanie po POST zwraca **303**, nie 307 — przeglądarka robi GET
 * na celu, zamiast powtarzać POST z tokenem (który jest już zużyty).
 * Logikę wyboru celu i ochronę przed podwójnym `POST /verify` trzyma
 * `potwierdzEmail()`, żeby dała się przetestować bez Nexta.
 */

function pole(form: FormData, nazwa: string): string | null {
  const wartosc = form.get(nazwa);
  return typeof wartosc === 'string' && wartosc.trim() ? wartosc : null;
}

/**
 * Bazowy adres odpowiedzi — tak samo jak w `/auth/callback`: na Vercelu
 * `origin` bywa wewnętrzny, więc bierzemy `x-forwarded-host`.
 */
function baza(request: NextRequest): string {
  const { origin } = new URL(request.url);
  if (process.env.NODE_ENV === 'development') return origin;

  const forwardedHost = request.headers.get('x-forwarded-host');
  return forwardedHost ? `https://${forwardedHost}` : origin;
}

function przekieruj(request: NextRequest, cel: string): NextResponse {
  return NextResponse.redirect(new URL(cel, baza(request)), 303);
}

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return przekieruj(
      request,
      `/auth/error?error=${encodeURIComponent('Nie udało się odczytać formularza')}`,
    );
  }

  const supabase = await createClient();
  const cookieNext = odczytajCookieZaproszenia(
    request.cookies.get(COOKIE_ZAPROSZENIA)?.value,
  );

  const cel = await potwierdzEmail({
    token_hash: pole(form, 'token_hash'),
    code: pole(form, 'code'),
    type: pole(form, 'type'),
    next: pole(form, 'next'),
    cookieNext,
    klient: {
      verifyOtp: ({ type, token_hash }) =>
        supabase.auth.verifyOtp({ type, token_hash }),
      exchangeCodeForSession: (code) =>
        supabase.auth.exchangeCodeForSession(code),
      getUser: () => supabase.auth.getUser(),
      zapiszZgode: () => ensureConsentRecord(),
    },
  });

  const odpowiedz = przekieruj(request, cel);
  // Kontekst zaproszenia został zużyty przez udane potwierdzenie. Przy błędzie
  // ciasteczko zostaje, żeby ponowna próba (np. z właściwej przeglądarki)
  // nadal wróciła na zaproszenie.
  if (!cel.startsWith('/auth/error')) {
    odpowiedz.cookies.delete(COOKIE_ZAPROSZENIA);
  }
  return odpowiedz;
}
