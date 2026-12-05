import { NextResponse } from 'next/server';
import { resetDemoDaily } from '@/lib/demo';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }

  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    await resetDemoDaily();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[reset-demo] Daily reset failed:', error);
    return NextResponse.json({ error: 'Daily demo reset failed.' }, { status: 500 });
  }
}
