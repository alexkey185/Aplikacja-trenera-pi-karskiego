import { updateSession } from '@/lib/supabase/proxy';
import { type NextRequest, NextResponse } from 'next/server';

function detectDevice(request: NextRequest): 'mobile' | 'desktop' {
  const ua = request.headers.get('user-agent') ?? '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
  return isMobile ? 'mobile' : 'desktop';
}

export async function proxy(request: NextRequest) {
  const device = detectDevice(request);

  // Ustaw cookie dla SSR (jeśli jeszcze nie ma albo jest inne)
  const existing = request.cookies.get('device')?.value;
  if (existing !== device) {
    request.cookies.set('device', device);
  }

  const response = await updateSession(request);

  // Ustaw cookie na odpowiedzi (accessible dla Server Components)
  response.cookies.set('device', device, {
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