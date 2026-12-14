import { updateSession } from '@/lib/supabase/proxy';
import { COOKIE_URZADZENIA, wykryjPlatforme } from '@/lib/platforma';
import { type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  // Trzy warianty zamiast mobile/desktop: Android i iOS mają osobne widoki
  // pulpitu i dolnej nawigacji, więc poprawka jednej platformy nie musi
  // dotykać drugiej. Wartość trafia do cookie i z niego czyta `getDevice()`.
  const device = wykryjPlatforme(request.headers.get('user-agent') ?? '');

  // Ustaw cookie dla SSR (jeśli jeszcze nie ma albo jest inne — w tym stare
  // `mobile` z poprzedniej wersji, które musi zostać zastąpione).
  const existing = request.cookies.get(COOKIE_URZADZENIA)?.value;
  if (existing !== device) {
    request.cookies.set(COOKIE_URZADZENIA, device);
  }

  const response = await updateSession(request);

  // Ustaw cookie na odpowiedzi (accessible dla Server Components)
  response.cookies.set(COOKIE_URZADZENIA, device, {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|_next/data|favicon.ico|manifest\\.json|sw\\.js|robots\\.txt|sitemap\\.xml|icons/|screenshots/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|js|mjs|css|woff|woff2|ttf|otf|map)$).*)',
  ],
};