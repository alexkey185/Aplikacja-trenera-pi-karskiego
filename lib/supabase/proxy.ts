import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  NAGLOWEK_KLUCZA_WARMUP,
  NAGLOWEK_WARMUP_WEWNETRZNY,
  czyWarmup,
  czyZadanieWarmup,
} from '@/lib/warmup';

const PUBLIC_PATHS = [
  '/',
  '/start',
  '/prywatnosc',
  '/regulamin',
  // Instrukcja instalacji PWA — rodzic trafia tu z WhatsAppa **przed**
  // zalogowaniem, więc trasa musi być publiczna.
  '/instalacja',
  '/auth',
  '/demo',
  '/zaproszenia',
  '/talent-landing-v10-intro.html',
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => {
    if (path === '/') return pathname === '/';
    return pathname === path || pathname.startsWith(path + '/');
  });
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/' && request.nextUrl.searchParams.has('code')) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/callback';
    return NextResponse.redirect(url);
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next({ request });
  }

  // Warmup dla crona (cron-job.org): `GET`/`HEAD` na `/dashboard` albo `/rodzic`
  // z poprawnym `x-warmup-key` przechodzi bez weryfikacji sesji i bez `307` na
  // logowanie. Nagłówek wewnętrzny ustawiamy dopiero tutaj, po sprawdzeniu
  // klucza (proxy.ts wcześniej usuwa ewentualny przychodzący
  // `x-talent-warmup`, więc nie da się go podszyć z zewnątrz). W trybie warmup
  // NIE wołamy `getClaims()` — nie ma sesji, nie ma czego odświeżać, a właśnie
  // brak round-tripu do Supabase Auth jest sednem tej ścieżki.
  if (czyZadanieWarmup(request.method, pathname)) {
    const klucz = request.headers.get(NAGLOWEK_KLUCZA_WARMUP);
    if (czyWarmup(klucz)) {
      request.headers.set(NAGLOWEK_WARMUP_WEWNETRZNY, '1');
      return NextResponse.next({ request });
    }
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() weryfikuje podpis JWT LOKALNIE (klucze JWKS są cache'owane
  // w pamięci procesu) i odświeża sesję, gdy token wygasł. Przy kluczach
  // symetrycznych (HS256) auth-js sam robi fallback do getUser(), więc
  // autoryzacja pozostaje pełna — po prostu bez dodatkowego round-tripu
  // do Supabase przy kluczach asymetrycznych.
  // getSession() tylko czyta ciasteczko — NIE używaj go do autoryzacji.
  const authStart = Date.now();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub ?? null;
  // Diagnostyka czasu spędzonego na auth (widać w DevTools → Timing).
  // Po dłuższym uśpieniu token jest wygasły, więc tutaj pojawia się
  // round-trip do Supabase (refresh_token) — to on wydłuża start PWA.
  const authDuration = Date.now() - authStart;

  if (claimsError || !userId) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/login';
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    // Ten sam pomiar co na 200 — bez niego właśnie NAJGORSZY przypadek
    // (wygasły token → 307 na login) nie pokazywałby w DevTools, ile z tego
    // czasu zjadł round-trip do Supabase. Do pomiaru startu PWA to jedyna
    // ścieżka, której wcześniej nie było widać.
    redirectResponse.headers.set(
      'Server-Timing',
      `auth;desc="Supabase auth";dur=${authDuration}`,
    );
    return redirectResponse;
  }

  supabaseResponse.headers.set('Server-Timing', `auth;desc="Supabase auth";dur=${authDuration}`);

  return supabaseResponse;
}