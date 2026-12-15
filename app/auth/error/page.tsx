import Link from 'next/link';
import { AlertTriangle, ArrowLeft, LogIn } from 'lucide-react';
import { kodDiagnostyczny, translateUrlError } from '@/lib/errors';
import { safeNext } from '@/lib/auth/safe-redirect';

/**
 * Komunikaty, po których wiadomo, że problemem jest **zużyty** link,
 * a nie złe dane. Supabase zwraca m.in. „One-time token not found”
 * (drugi `POST /verify` w tej samej sekundzie) i „Email link is invalid
 * or has expired”. Dla użytkownika to zwykle skaner poczty albo powtórne
 * kliknięcie — nie jego błąd, więc dostaje konkretną instrukcję.
 */
const WZOR_ZUZYTY_LINK =
  /one-time token|already (?:been )?used|invalid or has expired|otp_expired|token has expired|email link is invalid|otp_already_used/;


export default async function ErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; powod?: string }>;
}) {
  const params = await searchParams;
  const raw = params.error ?? null;
  const message = translateUrlError(raw);
  // Na ekran trafia wyłącznie zwarty kod (`otp_expired`), a nie surowy tekst
  // z parametru — ten potrafi zawierać nazwy tabel i polityk RLS.
  const kod = kodDiagnostyczny(raw);

  // `next` wraca na ekran logowania, żeby po potwierdzeniu konta rodzic
  // z zaproszenia nie zaczynał od pustego pulpitu trenera.
  const nextPath = safeNext(params.next, '/dashboard');
  const loginHref =
    nextPath !== '/dashboard'
      ? `/auth/login?next=${encodeURIComponent(nextPath)}`
      : '/auth/login';

  const surowy = (raw ?? '').toLowerCase();
  const zuzytyLink =
    params.powod === 'link' || WZOR_ZUZYTY_LINK.test(surowy);
  const bladStanuOAuth = kod === 'flow_state_not_found';

  return (
    <div className="bg-surface-1/80 backdrop-blur-md border border-red-400/30 rounded-3xl p-6 shadow-2xl shadow-black/60 text-center">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-red-400 via-red-500 to-red-700 shadow-2xl shadow-red-500/30 mb-4">
        <AlertTriangle className="w-7 h-7 text-fg" strokeWidth={2.5} />
      </div>

      <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
        Wystąpił problem
      </h1>
      <p className="text-sm text-fg-muted leading-relaxed mb-4 max-w-xs mx-auto">
        {zuzytyLink
          ? 'Ten link był już użyty (czasem robi to automatycznie program pocztowy). Jeśli konto zostało już potwierdzone, po prostu zaloguj się poniżej.'
          : message}
      </p>

      {bladStanuOAuth && (
        <p className="text-xs text-fg-faint leading-relaxed mb-4 max-w-xs mx-auto">
          Upewnij się, że masz włączoną obsługę plików cookie oraz wyłączony VPN
          lub tryb prywatny z blokadą śledzenia, a następnie spróbuj ponownie.
        </p>
      )}

      {zuzytyLink && (
        <p className="text-xs text-fg-faint leading-relaxed mb-6 max-w-xs mx-auto">
          Nie pamiętasz, czy konto jest potwierdzone? Zaloguj się — jeśli
          e-mail nie jest jeszcze potwierdzony, dostaniesz nowy link.
        </p>
      )}

      {kod && (
        <p className="text-[10px] text-fg-faint font-mono mb-6 break-all">
          Kod: {kod}
        </p>
      )}

      <div className="space-y-2">
        <Link
          href={loginHref}
          className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5"
        >
          {zuzytyLink ? (
            <LogIn className="w-4 h-4" />
          ) : (
            <ArrowLeft className="w-4 h-4" />
          )}
          {zuzytyLink ? 'Zaloguj się' : 'Wróć do logowania'}
        </Link>
        <Link
          href="/profil/pomoc"
          className="inline-flex items-center justify-center gap-2 w-full bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3 rounded-2xl text-xs transition-all"
        >
          Zgłoś problem
        </Link>
      </div>
    </div>
  );
}