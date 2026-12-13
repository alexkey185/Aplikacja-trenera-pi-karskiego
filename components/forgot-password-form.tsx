'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Mail, Send, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { AuthField } from '@/components/AuthField';
import { SubmitButton } from '@/components/SubmitButton';
import { forgotPasswordSchema, zodToFieldErrors } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';
import { zbudujEmailRedirectTo } from '@/lib/auth/safe-redirect';
import { zapiszCookieZaproszenia } from '@/lib/auth/ciasteczko-zaproszenia';

export function ForgotPasswordForm({
  initialEmail = '',
  nextPath = '/dashboard',
}: {
  initialEmail?: string;
  nextPath?: string;
}) {
  // Reset hasła nie może zgubić kontekstu zaproszenia: oba powroty prowadzą
  // na logowanie z tym samym `next`, które użytkownik przyniósł z linku.
  const loginHref =
    nextPath !== '/dashboard'
      ? `/auth/login?next=${encodeURIComponent(nextPath)}`
      : '/auth/login';

  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string }>({});
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const supabase = useMemo(() => createClient(), []);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const result = forgotPasswordSchema.safeParse({ email });
    if (!result.success) {
      setFieldErrors(zodToFieldErrors(result.error));
      return;
    }
    setFieldErrors({});

    setIsLoading(true);

    try {
      // Reset hasła przenosi `next` tak samo jak rejestracja: po potwierdzeniu
      // maila i ustawieniu nowego hasła użytkownik wraca na logowanie, które
      // prowadzi go prosto do zaproszenia. Ciasteczko jest zapasem, gdy klient
      // poczty otworzy link bez query.
      zapiszCookieZaproszenia(nextPath);
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: zbudujEmailRedirectTo(window.location.origin, nextPath),
      });

      if (error) throw error;

      setSuccess(true);
    } catch (err) {
      setError(getErrorMessage(err));
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-surface-1/80 backdrop-blur-md border border-green-400/30 rounded-3xl p-6 shadow-2xl shadow-black/60 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30 mb-4">
          <CheckCircle2 className="w-7 h-7 text-fg" strokeWidth={2.5} />
        </div>
        <h2 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
          Sprawdź maila
        </h2>
        <p className="text-sm text-fg-muted leading-relaxed mb-6">
          Jeśli konto z adresem <strong className="text-fg">{email}</strong> istnieje,
          wysłaliśmy na nie link do zresetowania hasła.
        </p>
        <p className="text-xs text-fg-faint mb-6">
          Nie widzisz maila? Sprawdź folder spam.
        </p>
        <Link
          href={loginHref}
          className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Wróć do logowania
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 shadow-2xl shadow-black/60">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30 mb-4">
            <Mail className="w-7 h-7 text-fg" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl font-bold text-fg drop-shadow-lg">
            Zapomniałeś hasła?
          </h1>
          <p className="text-xs text-fg-muted mt-1 max-w-xs mx-auto">
            Wpisz email, na który założone jest konto - wyślemy link do zresetowania hasła.
          </p>
        </div>

        <form onSubmit={handleForgotPassword} noValidate className="space-y-4">
          <AuthField
            icon={Mail}
            label="Email"
            name="email"
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors({});
            }}
            placeholder="trener@example.com"
            error={fieldErrors.email}
          />

          {error && (
            <div
              role="alert"
              className="bg-red-500/15 border border-red-400/40 rounded-xl p-3 flex items-start gap-2 text-xs text-danger-soft animate-fadeIn"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <SubmitButton loadingLabel="Wysyłanie..." loading={isLoading}><Send className="w-4 h-4 flex-shrink-0" /><span>Wyślij link</span></SubmitButton>
        </form>

        <div className="mt-6 pt-5 border-t border-line text-center">
          <p className="text-xs text-fg-muted">
            Pamiętasz hasło?{' '}
            <Link
              href={loginHref}
              className="text-ok hover:text-ok-strong font-semibold transition-colors"
            >
              Wróć do logowania
            </Link>
          </p>
        </div>
      </div>

      <div className="text-center mt-6">
        {/* Zwykłe <a>, nie <Link>: pod "/" nie ma strony Next (rewrite serwuje
            statyczny dokument z public/), więc router nie dostałby payloadu RSC.
            Twarda nawigacja jest tu tym, czego chcemy — wychodzimy z appki. */}
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs text-fg-faint hover:text-fg-soft transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Powrót do strony głównej
        </a>
      </div>
    </div>
  );
}