import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { InstalacjaAplikacji } from './InstalacjaAplikacji';

/**
 * Publiczna instrukcja instalacji — jeden adres dla wszystkich kanałów:
 * wiadomości z zaproszeniem, karty `PWAInstallPrompt` i rozmowy na treningu.
 *
 * Strona jest w `PUBLIC_PATHS` (`lib/supabase/proxy.ts`), bo rodzic trafia tu
 * **przed** zalogowaniem — często świeżo po kliknięciu linku z WhatsAppa.
 * Dlatego nie ma tu niczego z bazy: tylko statyczna powłoka i komponent
 * kliencki, który rozpoznaje platformę.
 */

export const metadata: Metadata = {
  title: 'Talent.',
  description: 'Twoja drużyna, Twoje zasady',
};

export default function InstalacjaPage() {
  return (
    <main className="min-h-dvh bg-surface-0 px-4 py-10 text-fg">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-fg-muted transition-colors hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Strona główna
        </Link>

        <header className="mb-5">
          <h1 className="text-2xl font-bold leading-tight md:text-3xl">Zainstaluj Talent</h1>
          <p className="mt-1 text-sm leading-relaxed text-fg-muted">
            Ikona na ekranie głównym otwiera aplikację bez paska adresu. Na iPhone to jedyny
            sposób, żeby działały powiadomienia o treningach.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            Po dodaniu ikony rodzic może w Ustawieniach → Powiadomienia włączyć powiadomienia
            o odwołanych zajęciach, zmianie planu i przypomnieniach dzień przed treningiem.
          </p>
        </header>

        <InstalacjaAplikacji />

        <p className="mt-6 text-center text-xs text-fg-faint">
          Masz już konto?{' '}
          <Link href="/auth/login" className="font-semibold text-ok-strong underline">
            Zaloguj się
          </Link>
        </p>
      </div>
    </main>
  );
}
