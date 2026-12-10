import { NextResponse } from 'next/server';
import { usunPrzeterminowaneZaproszenia } from '@/lib/retencja-zaproszen-serwer';

/**
 * Retencja zaproszeń (Polityka prywatności, pkt 5): wygasłe i nieużywane
 * zaproszenia usuwamy 30 dni po wygaśnięciu, przyjęte — po 12 miesiącach.
 *
 * Ten sam wzorzec co `/api/cron/reset-demo`: `CRON_SECRET` z nagłówka
 * `Authorization`, żeby endpoint nie był publicznym „usuń zaproszenia”.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }

  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const wynik = await usunPrzeterminowaneZaproszenia();
    console.info('[czyszczenie-zaproszen]', wynik);
    return NextResponse.json({ success: true, ...wynik });
  } catch (error) {
    console.error('[czyszczenie-zaproszen] Sprzątanie nie powiodło się:', error);
    return NextResponse.json({ error: 'Sprzątanie zaproszeń nie powiodło się.' }, { status: 500 });
  }
}
