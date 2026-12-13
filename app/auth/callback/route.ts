import { type NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureConsentRecord } from '@/lib/consents';
import { getPendingTeamInvitePath, safeNext } from '@/lib/auth/safe-redirect';
import {
  COOKIE_ZAPROSZENIA,
  odczytajCookieZaproszenia,
} from '@/lib/auth/ciasteczko-zaproszenia';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next');

  const forwardedHost = request.headers.get('x-forwarded-host');
  const isLocal = process.env.NODE_ENV === 'development';
  const baseUrl = isLocal
    ? origin
    : forwardedHost
    ? `https://${forwardedHost}`
    : origin;

  if (!code) {
    return NextResponse.redirect(
      `${baseUrl}/auth/error?error=${encodeURIComponent('Brak kodu autoryzacji')}`
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error('OAuth callback error:', error);
    return NextResponse.redirect(
      `${baseUrl}/auth/error?error=${encodeURIComponent(error.message)}`
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.redirect(
      `${baseUrl}/auth/error?error=${encodeURIComponent(userError?.message ?? 'Nie udało się odczytać zalogowanego konta')}`,
    );
  }

  // P1.1: Zapisujemy zgodę RODO dla użytkowników OAuth
  await ensureConsentRecord();

  const fallback =
    getPendingTeamInvitePath(user.user_metadata) ??
    odczytajCookieZaproszenia(
      request.cookies.get(COOKIE_ZAPROSZENIA)?.value,
    ) ??
    '/dashboard';
  const next = safeNext(rawNext, fallback);
  const odpowiedz = NextResponse.redirect(`${baseUrl}${next}`);
  // Po udanym logowaniu Google kontekst zaproszenia jest już w `next` —
  // ciasteczko nie może odsyłać na nie przy kolejnym potwierdzeniu e-maila.
  odpowiedz.cookies.delete(COOKIE_ZAPROSZENIA);
  return odpowiedz;
}