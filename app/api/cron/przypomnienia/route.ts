import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { wyslijPrzypomnienia } from '@/lib/przypomnienia';

/**
 * Cron: przypomnienia push dzień przed zajęciami (Sprint B, etap 3).
 *
 * Harmonogram: `vercel.json` → `0 17 * * *` (17:00 UTC = 18:00 zimą,
 * 19:00 latem w Polsce). Vercel wysyła `Authorization: Bearer <CRON_SECRET>`
 * sam z siebie; ten sam nagłówek ustawia ręczne wywołanie.
 *
 * Zabezpieczenie jest lustrem `app/api/cron/reset-demo/route.ts`, z jedną
 * różnicą: nagłówek porównujemy w stałym czasie (`timingSafeEqual`), żeby po
 * czasie odpowiedzi nie dało się odgadnąć sekretu znak po znaku. Kody:
 *   503 — brak `CRON_SECRET` w środowisku (konfiguracja, nie atak),
 *   401 — brak albo zły nagłówek,
 *   200 — `{ success: true, wydarzenia, odbiorcy }` bez żadnych danych osobowych,
 *   500 — baza nie oddała listy wydarzeń (Vercel ponowi).
 *
 * `Cache-Control: no-store` na każdej odpowiedzi — to nie jest treść do
 * cache'owania na CDN.
 */
function stalePorownanie(a: string, b: string): boolean {
  const bajtyA = Buffer.from(a, 'utf8');
  const bajtyB = Buffer.from(b, 'utf8');
  // `timingSafeEqual` rzuca przy różnej długości — długość nagłówka nie jest
  // sekretem, więc sprawdzamy ją przed porównaniem.
  if (bajtyA.length !== bajtyB.length) return false;
  return timingSafeEqual(bajtyA, bajtyB);
}

const BEZ_CACHE = { 'Cache-Control': 'no-store' } as const;

export async function GET(request: Request) {
  const sekret = process.env.CRON_SECRET;
  if (!sekret) {
    return NextResponse.json(
      { error: 'CRON_SECRET is not configured.' },
      { status: 503, headers: BEZ_CACHE },
    );
  }

  const naglowek = request.headers.get('authorization') ?? '';
  if (!stalePorownanie(naglowek, `Bearer ${sekret}`)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401, headers: BEZ_CACHE });
  }

  try {
    const metryki = await wyslijPrzypomnienia();
    return NextResponse.json(
      { success: true, wydarzenia: metryki.wydarzenia, odbiorcy: metryki.odbiorcy },
      { headers: BEZ_CACHE },
    );
  } catch (error) {
    console.error('[przypomnienia] cron failed:', error);
    return NextResponse.json(
      { error: 'Przypomnienia failed.' },
      { status: 500, headers: BEZ_CACHE },
    );
  }
}
