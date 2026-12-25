'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Lock, Save, AlertCircle, ArrowLeft } from 'lucide-react';
import { AuthField } from '@/components/AuthField';
import { SubmitButton } from '@/components/SubmitButton';
import { updatePasswordSchema, zodToFieldErrors } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/errors';

export function UpdatePasswordForm({
  nextPath = null,
}: {
  /** Bezpieczny `?next=` z maila resetującego — wraca na logowanie z kontekstem. */
  nextPath?: string | null;
}) {
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string;
    repeatPassword?: string;
  }>({});
  const [isLoading, setIsLoading] = useState(false);

  const supabase = useMemo(() => createClient(), []);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const result = updatePasswordSchema.safeParse({ password, repeatPassword });
    if (!result.success) {
      setFieldErrors(zodToFieldErrors(result.error));
      return;
    }
    setFieldErrors({});

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) throw error;

      // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
      // Sukces: pełne wylogowanie + hard redirect na login.
      //
      // Dlaczego nie signOut({ scope: 'others' }):
      //   - scope: 'others' wylogowuje tylko INNE sesje, bieżąca
      //     zostaje aktywna. User ląduje na /auth/login, ale
      //     login/page.tsx widzi zalogowanego usera i robi
      //     redirect('/dashboard') - wygląda jakby wylogowanie
      //     nie zadziałało.
      //
      // Dlaczego window.location.href zamiast router.push:
      //   - hard reload czyści cały stan klienta (loading, cache SW)
      //   - standard dla operacji logout
      // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
      await supabase.auth.signOut();
      window.location.href = nextPath
        ? `/auth/login?next=${encodeURIComponent(nextPath)}`
        : '/auth/login';
    } catch (err) {
      setError(getErrorMessage(err));
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="bg-surface-1/80 backdrop-blur-md border border-line rounded-3xl p-6 shadow-2xl shadow-black/60">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30 mb-4">
            <Lock className="w-7 h-7 text-fg" strokeWidth={2.5} />
          </div>
          <h1 className="text-2xl font-bold text-fg drop-shadow-lg">
            Nowe hasło
          </h1>
          <p className="text-xs text-fg-muted mt-1 max-w-xs mx-auto">
            Wpisz nowe hasło do swojego konta. Po zapisie zaloguj się ponownie.
          </p>
        </div>

        <form onSubmit={handleUpdatePassword} noValidate className="space-y-4">
          <AuthField
            icon={Lock}
            label="Nowe hasło"
            name="password"
            id="update-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (fieldErrors.password) setFieldErrors((fe) => ({ ...fe, password: undefined }));
            }}
            placeholder="Minimum 8 znaków"
            error={fieldErrors.password}
          />

          <AuthField
            icon={Lock}
            label="Powtórz nowe hasło"
            name="repeat-password"
            id="update-repeat-password"
            type="password"
            autoComplete="new-password"
            value={repeatPassword}
            onChange={(v) => {
              setRepeatPassword(v);
              if (fieldErrors.repeatPassword) setFieldErrors((fe) => ({ ...fe, repeatPassword: undefined }));
            }}
            placeholder="Powtórz hasło"
            error={fieldErrors.repeatPassword}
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

          <SubmitButton loadingLabel="Zapisywanie..." loading={isLoading}><Save className="w-4 h-4 flex-shrink-0" /><span>Zmień hasło</span></SubmitButton>
        </form>

        <div className="mt-6 pt-5 border-t border-line text-center">
          <p className="text-xs text-fg-muted">
            Nie chcesz zmieniać?{' '}
            <Link
              href="/ustawienia"
              className="text-ok hover:text-ok-strong font-semibold transition-colors"
            >
              Wróć do ustawień
            </Link>
          </p>
        </div>
      </div>

      <div className="text-center mt-6">
        {/* Zwykłe <a>, nie <Link>: pod "/" nie ma strony Next — rewrite serwuje
            statyczny dokument HTML, więc router nie dostałby payloadu RSC. */}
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