import { NextResponse } from 'next/server';

/**
 * Publiczny klucz VAPID dla service workera.
 *
 * `PushToggle` dostaje ten sam klucz wkompilowany z `NEXT_PUBLIC_*`, ale
 * `sw.js` jest statycznym plikiem i nie ma dostępu do zmiennych build-time.
 * Bez tego endpointu handler `pushsubscriptionchange` nie umiałby odtworzyć
 * subskrypcji, gdy przeglądarka sama ją unieważni.
 *
 * Klucz publiczny nie jest sekretem — trafia do każdej przeglądarki, która
 * włącza powiadomienia.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const naglowki = { 'Cache-Control': 'no-store' } as const;

  if (!publicKey) {
    return NextResponse.json({ publicKey: null }, { status: 503, headers: naglowki });
  }

  return NextResponse.json({ publicKey }, { headers: naglowki });
}
