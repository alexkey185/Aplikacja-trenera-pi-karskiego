import Link from 'next/link';
import { Mail, ArrowLeft } from 'lucide-react';
import { safeNext } from '@/lib/auth/safe-redirect';
import { tokenZaproszeniaZPath } from '@/lib/zaproszenia';

export default async function SignUpSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = safeNext(params.next, '/dashboard');
  // Rejestracja z linku zaproszenia: po kliknięciu w mailu użytkownik ma
  // wrócić prosto do akceptacji drużyny, a nie na pusty pulpit trenera.
  const zaproszenie = tokenZaproszeniaZPath(nextPath);

  return (
    <div className="bg-surface-1/80 backdrop-blur-md border border-green-400/30 rounded-3xl p-6 shadow-2xl shadow-black/60 text-center">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-400 via-green-500 to-green-700 shadow-2xl shadow-green-500/30 mb-4">
        <Mail className="w-7 h-7 text-fg" strokeWidth={2.5} />
      </div>
      <h1 className="text-2xl font-bold text-fg drop-shadow-lg mb-2">
        Dziękujemy!
      </h1>
      <p className="text-sm text-fg-muted leading-relaxed mb-6">
        Link potwierdzający został wysłany na podany adres e-mail. Sprawdź
        skrzynkę i kliknij link, aby aktywować konto.
      </p>
      {zaproszenie && (
        <div className="mb-6 rounded-2xl border border-ok/40 bg-overlay-1 p-4 text-left">
          <p className="text-sm font-semibold text-fg">
            Masz zaproszenie do drużyny
          </p>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Otwórz link potwierdzający w <strong className="text-fg-soft">tej
            samej przeglądarce</strong>, w której zakładasz konto (najlepiej
            Chrome lub Safari, nie w okienku WhatsAppa). Po potwierdzeniu
            wrócisz prosto do akceptacji zaproszenia.
          </p>
        </div>
      )}
      <p className="text-xs text-fg-faint mb-6">
        Nie widzisz maila? Sprawdź folder spam. Jeśli masz już konto z tym
        adresem, mail nie zostanie wysłany — wróć do logowania i użyj swojego
        hasła.
      </p>
      <Link
        href={`/auth/login?next=${encodeURIComponent(nextPath)}`}
        className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold py-3.5 rounded-2xl transition-all hover:shadow-xl hover:shadow-green-500/50 hover:-translate-y-0.5"
      >
        <ArrowLeft className="w-4 h-4" />
        Wróć do logowania
      </Link>
    </div>
  );
}