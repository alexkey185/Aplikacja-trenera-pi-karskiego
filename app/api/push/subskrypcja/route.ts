import { NextResponse } from 'next/server';
import { zapiszSubskrypcje } from '@/lib/powiadomienia-akcje';
import { getAuthUserId } from '@/lib/auth';

/**
 * Zapis nowej subskrypcji push z service workera.
 *
 * Ten sam kod co Server Action `zapiszSubskrypcje` (walidacja, limity, RLS),
 * ale dostępny po HTTP: service worker nie potrafi wywołać akcji serwera,
 * bo wymagałoby to identyfikatora akcji z bundla Next.
 *
 * Używany tylko przez `pushsubscriptionchange` w `sw.js` — czyli gdy
 * przeglądarka sama unieważni i odtworzy subskrypcję. Zwykłe włączanie
 * powiadomień nadal idzie przez Server Action.
 *
 * Allowlisty punktów końcowych (S1) nie ma tutaj osobno: `zapiszSubskrypcje`
 * waliduje `endpoint` tym samym schematem Zod co Server Action, więc HTTP
 * i akcja odrzucają dokładnie te same adresy.
 */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const userId = await getAuthUserId();
  if (!userId) {
    // Bez sesji nie ma do kogo przypisać subskrypcji. Service worker
    // ignoruje ten błąd — użytkownik włączy push po zalogowaniu.
    return NextResponse.json({ ok: false, message: 'Musisz być zalogowany.' }, { status: 401 });
  }

  let dane: unknown;
  try {
    dane = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Nieprawidłowe dane subskrypcji.' },
      { status: 400 },
    );
  }

  const wejscie = (dane ?? {}) as { subskrypcja?: unknown; userAgent?: unknown };
  const userAgent = typeof wejscie.userAgent === 'string' ? wejscie.userAgent : undefined;

  const wynik = await zapiszSubskrypcje(wejscie.subskrypcja, userAgent);
  return NextResponse.json(wynik, { status: wynik.ok ? 200 : 400 });
}
