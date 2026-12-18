'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureDemoSeeded } from '@/lib/demo';
import { czyKontoDemo } from '@/lib/demo-guard';
import { enforceRateLimit } from '@/lib/rate-limit';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { ACTIVE_DRUZYNA_COOKIE } from '@/lib/constants';
import {
  klasyfikujUrzadzenie,
  kluczDeduplikacjiZadania,
  zapiszMetrykeDemo,
} from '@/lib/demo-metrics';
import { redirect } from 'next/navigation';

export async function loginAsDemo(formData: FormData) {
  // `/demo` jest trasą publiczną, a ta akcja tworzy magic-link na wspólnym
  // koncie demo przez Admin API. Bez limitu pętla żądań z jednego adresu
  // unieważniała linki innym odwiedzającym (każdy `generateLink` kasuje
  // poprzedni). Limit siedzi na IP, bo użytkownik może jeszcze nie być
  // zalogowany — a to właśnie niezalogowany może tu wejść.
  const naglowki = await headers();
  const ip = naglowki.get('x-forwarded-for')?.split(',')[0]?.trim() || 'nieznany';
  try {
    await enforceRateLimit(`ip:${ip}`, 'loginAsDemo', 10, 3600);
  } catch (blad) {
    redirect(
      `/demo?error=${encodeURIComponent(
        blad instanceof Error ? blad.message : 'Za dużo prób. Spróbuj ponownie później.',
      )}`,
    );
  }

  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();
  // To samo rozpoznanie co w strażnikach zaproszeń/logo — jeden warunek,
  // żeby „kto jest demo” nie rozjechało się między ekranami.
  const isDemoUser = czyKontoDemo(currentUser);

  if (currentUser && !isDemoUser && formData.get('confirmSwitch') !== 'on') {
    redirect('/demo?error=Potwierdź%20przełączenie%20na%20wspólne%20konto%20demo.');
  }

  let failure: string | null = null;
  try {
    const demoUser = await ensureDemoSeeded();
    if (!demoUser.email) throw new Error('Konto demo nie ma adresu e-mail.');

    const admin = createAdminClient();
    const { data: team, error: teamError } = await admin
      .from('druzyny')
      .select('id')
      .eq('user_id', demoUser.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (teamError || !team) {
      console.error('[loginAsDemo] drużyna demo:', teamError);
      throw new Error('Nie udało się wybrać drużyny demo.');
    }

    const { data, error } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: demoUser.email,
    });

    if (error || !data.properties.hashed_token) {
      console.error('[loginAsDemo] magic link:', error);
      throw new Error('Nie udało się przygotować logowania demo.');
    }

    const { error: verifyError } = await supabase.auth.verifyOtp({
      type: 'magiclink',
      token_hash: data.properties.hashed_token,
    });
    if (verifyError) {
      console.error('[loginAsDemo] verifyOtp:', verifyError);
      throw new Error('Nie udało się zalogować do demo.');
    }
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_DRUZYNA_COOKIE, team.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      secure: process.env.NODE_ENV === 'production',
    });
  } catch (error) {
    console.error('[loginAsDemo] Failed to start demo:', error);
    failure = error instanceof Error ? error.message : 'Nie udało się uruchomić demo.';
  }

  if (failure) {
    redirect(`/demo?error=${encodeURIComponent(failure)}`);
  }

  // Analityka demo (RODO): liczymy dopiero udane wejście do wspólnego konta.
  // `after` wykonuje się także przy `redirect` — odpowiedź leci od razu,
  // a licznik dobija w tle; błąd metryki nigdy nie przerywa logowania.
  after(() =>
    zapiszMetrykeDemo('demo_session_started', klasyfikujUrzadzenie(naglowki.get('user-agent')), {
      kluczDeduplikacji: kluczDeduplikacjiZadania(naglowki),
    }),
  );
  redirect('/dashboard');
}