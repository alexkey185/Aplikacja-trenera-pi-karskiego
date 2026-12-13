import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/forgot-password-form';
import { ArrowLeft } from 'lucide-react';
import { safeNext } from '@/lib/auth/safe-redirect';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string }>;
}) {
  const params = await searchParams;
  // Prefill z linku „Nie pamiętam hasła" na stronie logowania.
  const initialEmail =
    typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  // Kontekst zaproszenia musi przetrwać reset hasła — inaczej rodzic po
  // zmianie hasła startuje z ogólnego logowania i gubi `/zaproszenia/<token>`.
  const nextPath = safeNext(params.next, '/dashboard');
  const loginHref =
    nextPath !== '/dashboard'
      ? `/auth/login?next=${encodeURIComponent(nextPath)}`
      : '/auth/login';

  return (
    <>
      <Link
        href={loginHref}
        className="fixed top-6 left-6 z-30 w-10 h-10 rounded-xl bg-overlay-2 hover:bg-overlay-3 backdrop-blur-md border border-line-strong flex items-center justify-center text-fg transition-colors"
        aria-label="Powrót do logowania"
      >
        <ArrowLeft className="w-5 h-5" />
      </Link>

      <ForgotPasswordForm initialEmail={initialEmail} nextPath={nextPath} />
    </>
  );
}