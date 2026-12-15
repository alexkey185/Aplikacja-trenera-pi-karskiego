import 'server-only';

import { randomBytes } from 'node:crypto';
import type { User } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { getDzisISO } from '@/lib/dates';
import { graniceMiesiacaDemo } from '@/lib/demo-harmonogram';

const LEGACY_TEST_EMAIL = 'test@test.pl';

function getDemoEmail(): string {
  const email = (process.env.DEMO_ACCOUNT_EMAIL ?? 'demo@example.com').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === LEGACY_TEST_EMAIL) {
    throw new Error('Ustaw poprawny DEMO_ACCOUNT_EMAIL, inny niż konto testowe E2E.');
  }
  return email;
}

async function findUserByEmail(
  email: string,
  admin: ReturnType<typeof createAdminClient>,
): Promise<User | null> {
  const perPage = 1000;
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Nie udało się sprawdzić konta demo: ${error.message}`);
    }

    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < perPage) return null;
  }

  throw new Error('Nie udało się znaleźć konta demo wśród użytkowników.');
}

export async function ensureDemoAccount(): Promise<User> {
  const email = getDemoEmail();
  const admin = createAdminClient();
  const { data: config, error: configError } = await admin
    .from('demo_config')
    .select('user_id')
    .eq('singleton', true)
    .maybeSingle();

  if (configError) {
    throw new Error(`Nie udało się odczytać konfiguracji demo: ${configError.message}`);
  }

  if (config?.user_id) {
    const { data, error } = await admin.auth.admin.getUserById(config.user_id);
    if (error) {
      throw new Error(`Nie udało się pobrać konta demo: ${error.message}`);
    }
    if (data.user.email?.toLowerCase() !== email) {
      throw new Error('DEMO_ACCOUNT_EMAIL nie zgadza się z zapisanym kontem demo.');
    }
    if (data.user.app_metadata?.is_demo === true) return data.user;

    const { data: updated, error: updateError } = await admin.auth.admin.updateUserById(
      data.user.id,
      { app_metadata: { ...data.user.app_metadata, is_demo: true } },
    );
    if (updateError) {
      throw new Error(`Nie udało się oznaczyć konta demonstracyjnego: ${updateError.message}`);
    }
    return updated.user;
  }

  let user = await findUserByEmail(email, admin);
  if (user && user.app_metadata?.is_demo !== true) {
    throw new Error('Wybrany DEMO_ACCOUNT_EMAIL jest już używany przez zwykłe konto.');
  }

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: randomBytes(32).toString('base64url'),
      email_confirm: true,
      app_metadata: { is_demo: true },
      user_metadata: { full_name: 'Talent Demo' },
    });

    if (error) {
      user = await findUserByEmail(email, admin);
      if (!user || user.app_metadata?.is_demo !== true) {
        throw new Error(`Nie udało się utworzyć konta demo: ${error.message}`);
      }
    } else {
      user = data.user;
    }
  }

  if (!user.email_confirmed_at) {
    const { data, error } = await admin.auth.admin.updateUserById(user.id, {
      email_confirm: true,
    });
    if (error) {
      throw new Error(`Nie udało się potwierdzić konta demo: ${error.message}`);
    }
    user = data.user;
  }

  const { error: saveConfigError } = await admin.from('demo_config').upsert(
    { singleton: true, user_id: user.id, updated_at: new Date().toISOString() },
    { onConflict: 'singleton' },
  );
  if (saveConfigError) {
    throw new Error(`Nie udało się zapisać konfiguracji demo: ${saveConfigError.message}`);
  }

  return user;
}

export async function ensureDemoSeeded(): Promise<User> {
  const user = await ensureDemoAccount();
  const admin = createAdminClient();
  const { data: team, error } = await admin
    .from('druzyny')
    .select('id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Nie udało się sprawdzić danych demo: ${error.message}`);
  }

  let needsReset = !team;
  if (team) {
    // Harmonogram demo obejmuje wyłącznie bieżący miesiąc. Gdy na przełomie
    // miesięcy poranny cron jeszcze nie zdążył go odświeżyć, sam seed nie może
    // zostawić pustego kalendarza — wtedy resetujemy dane od razu.
    const { pierwszyDzien, ostatniDzien } = graniceMiesiacaDemo(getDzisISO());
    const { count, error: scheduleError } = await admin
      .from('treningi')
      .select('id', { count: 'exact', head: true })
      .eq('druzyna_id', team.id)
      .gte('data', pierwszyDzien)
      .lte('data', ostatniDzien);

    if (scheduleError) {
      throw new Error(`Nie udało się sprawdzić harmonogramu demo: ${scheduleError.message}`);
    }
    needsReset = (count ?? 0) === 0;
  }

  if (needsReset) {
    const { error: resetError } = await admin.rpc('reset_demo_data');
    if (resetError) {
      throw new Error(`Nie udało się przygotować danych demo: ${resetError.message}`);
    }
  }

  return user;
}

export async function resetDemoDaily(): Promise<void> {
  await ensureDemoAccount();
  const admin = createAdminClient();
  const { error } = await admin.rpc('reset_demo_data');
  if (error) {
    throw new Error(`Nie udało się zresetować danych demo: ${error.message}`);
  }
}
