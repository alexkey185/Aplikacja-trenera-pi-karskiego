import { updateSession } from '@/lib/supabase/proxy';
import { COOKIE_URZADZENIA, wykryjPlatforme } from '@/lib/platforma';
import { NAGLOWEK_WARMUP_WEWNETRZNY } from '@/lib/warmup';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Kanoniczny host produkcyjny: logowanie OAuth zapisuje PKCE `code_verifier`
 * w ciasteczku przypisanym do hosta. Wejście na `talentapp.pl`, a powrót z
 * Google na `www.talentapp.pl` (albo odwrotnie) gubi to ciasteczko i kończy
 * się `flow_state_not_found`. Przekierowanie musi więc wykonać się PRZED
 * logowaniem — na samym początku proxy, zanim `updateSession` cokolwiek
 * ustawi w odpowiedzi.
 *
 * Tylko produkcja i dokładnie goły host `talentapp.pl` (bez `www`, bez
 * localhosta i hostów preview Vercela). Dzięki temu `www.talentapp.pl` nie
 * wpada w pętlę, a `npm run dev` oraz deploymenty preview działają jak dotąd.
 */
function przekierowanieNaKanonicznyHost(request: NextRequest): NextResponse | null {
  const host = request.headers.get('host')?.trim().toLowerCase();
  if (process.env.NODE_ENV !== 'production' || host !== 'talentapp.pl') {
    return null;
  }

  const url = request.nextUrl.clone();
  url.protocol = 'https:';
  url.hostname = 'www.talentapp.pl';
  url.port = '';
  return NextResponse.redirect(url, 308);
}

export async function proxy(request: NextRequest) {
  // 308 zachowuje metodę i ciało żądania, a `clone()` zachowuje ścieżkę oraz
  // cały query string (m.in. `next` z zaproszenia).
  const kanoniczny = przekierowanieNaKanonicznyHost(request);
  if (kanoniczny) return kanoniczny;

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

  // Ochrona przed spoofingiem: wewnętrzny nagłówek warmup nigdy nie może
  // przyjść z zewnątrz. Usuwamy go, ZANIM `updateSession` cokolwiek przeczyta —
  // jedyne miejsce, które go ustawia, to `updateSession` po weryfikacji
  // `x-warmup-key` względem `WARMUP_SECRET`.
  request.headers.delete(NAGLOWEK_WARMUP_WEWNETRZNY);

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