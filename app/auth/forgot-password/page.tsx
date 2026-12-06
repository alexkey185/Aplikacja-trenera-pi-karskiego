import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/forgot-password-form';
import { ArrowLeft } from 'lucide-react';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  // Prefill z linku „Nie pamiętam hasła" na stronie logowania.
  const initialEmail =
    typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';

  return (
    <>
      <Link
        href="/auth/login"
        className="fixed top-6 left-6 z-30 w-10 h-10 rounded-xl bg-overlay-2 hover:bg-overlay-3 backdrop-blur-md border border-line-strong flex items-center justify-center text-fg transition-colors"
        aria-label="Powrót do logowania"
      >
        <ArrowLeft className="w-5 h-5" />
      </Link>

      <ForgotPasswordForm initialEmail={initialEmail} />
    </>
  );
}