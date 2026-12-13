import Link from 'next/link';
import { ArrowLeft, MailCheck, ShieldCheck } from 'lucide-react';
import { odczytajTypOtp } from '@/lib/auth/cel-po-potwierdzeniu';
import { safeNext } from '@/lib/auth/safe-redirect';
import { SCIEZKA_WERYFIKACJI } from '@/lib/auth/potwierdzenie-email';

export const dynamic = 'force-dynamic';

/**
 * Ekran potwierdzenia e-maila — **celowo bez konsumowania tokenu**.
 *
 * Do 2026-12-13 był tu route handler GET, który od razu wołał `verifyOtp()`.
 * Wtedy każdy automatyczny skaner linków w poczcie (WP Poczta, Onet,
 * Outlook, Apple Mail) zużywał jednorazowy token, zanim człowiek kliknął —
 * z tego samego powodu w logach Supabase pojawiało się podwójne
 * `POST /verify` (`200`, potem `403 One-time token not found`).
 *
 * Teraz link z `token_hash` otwiera tylko ten statyczny formularz. Token leci
 * w `POST /auth/confirm/verify` dopiero po kliknięciu „Potwierdź konto”,
 * więc bot robiący GET nie ma czego zużyć. Formularz działa też bez
 * JavaScriptu (zwykły `<form method="post">`), co jest ważne w przeglądarkach
 * wbudowanych w aplikacje pocztowe.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{
    token_hash?: string;
    type?: string;
    code?: string;
    next?: string;
  }>;
}) {
  const params = await searchParams;
  const type = odczytajTypOtp(params.type);
  const tokenHash =
    typeof params.token_hash === 'string' && params.token_hash.trim()
      ? params.token_hash
      : null;
  const code = typeof params.code === 'string' && params.code.trim() ? params.code : null;
  const next = safeNext(params.next, '/dashboard');

  const maToken = Boolean(tokenHash && type);
  const maKod = Boolean(code);
  const linkKompletny = maToken || maKod;

  const loginHref =
    next !== '/dashboard'
      ? `/auth/login?next=${encodeURIComponent(next)}`
      : '/auth/login';

  const akcja =
    type === 'recovery'
      ? 'Ustaw nowe hasło'
      : type === 'email_change' || type === 'email'
        ? 'Potwierdź nowy adres'
        : 'Potwierdź konto';

  return (
    <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 shadow-2xl shadow-black/60 text-center">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30 mb-4">
        {linkKompletny ? (
          <MailCheck className="w-7 h-7 text-fg" strokeWidth={2.5} />
        ) : (
          <ShieldCheck className="w-7 h-7 text-fg" strokeWidth={2.5} />
        )}
      </div>

      <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
        {linkKompletny ? 'Jeszcze jeden klik' : 'Link jest niekompletny'}
      </h1>

      {linkKompletny ? (
        <>
          <p className="text-sm text-fg-muted leading-relaxed mb-2">
            Potwierdź swój adres e-mail, aby dokończyć. Link jest jednorazowy —
            otwarcie go w programie pocztowym nie zużywa tokenu, dopiero
            przycisk poniżej.
          </p>
          <p className="text-xs text-fg-faint leading-relaxed mb-6">
            Ten ekran chroni link przed automatycznym użyciem przez skaner
            wiadomości.
          </p>

          <form method="post" action={SCIEZKA_WERYFIKACJI} className="space-y-3">
            {tokenHash && <input type="hidden" name="token_hash" value={tokenHash} />}
            {type && <input type="hidden" name="type" value={type} />}
            {code && <input type="hidden" name="code" value={code} />}
            <input type="hidden" name="next" value={next} />

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {akcja}
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="text-sm text-fg-muted leading-relaxed mb-6">
            W adresie brakuje tokenu potwierdzającego. Otwórz link z maila
            jeszcze raz — jeśli był już użyty, po prostu zaloguj się poniżej.
          </p>
          <Link
            href={loginHref}
            className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Przejdź do logowania
          </Link>
        </>
      )}

      {linkKompletny && (
        <p className="mt-5 text-xs text-fg-faint">
          Konto już potwierdzone?{' '}
          <Link href={loginHref} className="font-semibold text-ok hover:text-ok-strong underline underline-offset-2">
            Zaloguj się
          </Link>
        </p>
      )}
    </div>
  );
}
