import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shield } from 'lucide-react';
import { AppBackground } from '@/components/AppBackground';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { RodzicBottomNav } from '@/components/RodzicBottomNav';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getAuthUserId } from '@/lib/auth';
import { getDruzyny } from '@/lib/druzyny';

const LINKI_NAWIGACJI = [
  { href: '/rodzic', label: 'Panel' },
  { href: '/rodzic/kalendarz', label: 'Kalendarz' },
  { href: '/rodzic/ustawienia', label: 'Ustawienia' },
] as const;

/**
 * Wydzielona grupa tras dla opiekunów (/rodzic/*).
 *
 * Rodzic nie widzi nawigacji trenera (pulpit, kadra, statystyki), bo RLS nie
 * daje mu dostępu do danych drużyny. Trener, który jest też rodzicem, dostaje
 * dodatkowy link powrotny do panelu trenera — oba obszary współistnieją.
 */
export default async function RodzicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = await getAuthUserId();
  if (!userId) redirect('/auth/login');

  const druzyny = await getDruzyny();
  const maPanelTrenera = druzyny.some((druzyna) => druzyna.rola !== 'rodzic');

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface-0">
      <AppBackground />

      {/*
        Logo | nawigacja rodzica (od `md`) | skrót do panelu trenera.

        Na telefonie pigułki nawigacji znikają, bo ich miejsce zajmuje
        `RodzicBottomNav` — trzy pozycje z celem dotyku 54 px zamiast linków
        wielkości 28 px wpakowanych w nagłówek. W nagłówku zostaje logo
        i opcjonalny skrót do panelu trenera (sama ikona, nazwę trzyma
        `aria-label`). Wylogowanie mieszka w `/rodzic/ustawienia` — ikona
        w prawym górnym rogu stała obok logo na wyciągnięcie palca i kończyła
        sesję przy przypadkowym dotknięciu.
      */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 pt-5 md:px-6">
        <Link href="/rodzic" className="text-3xl font-black tracking-tighter text-fg">
          talent<span className="text-ok">.</span>
        </Link>
        <div className="flex items-center gap-2">
          <nav
            aria-label="Nawigacja rodzica"
            className="hidden items-center gap-1 rounded-xl border border-line bg-surface-1/70 p-1 md:flex"
          >
            {LINKI_NAWIGACJI.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          {maPanelTrenera && (
            <Link
              href="/dashboard"
              aria-label="Panel trenera"
              title="Panel trenera"
              className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-1/70 px-2.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
            >
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Panel trenera</span>
            </Link>
          )}
        </div>
      </header>

      {/* `pb-24` robi na telefonie miejsce na dolną nawigację (56 px + safe area). */}
      <main className="relative z-10 w-full flex-1 pb-24 md:pb-10">
        <div className="mx-auto w-full max-w-4xl p-4 md:p-6">{children}</div>
      </main>

      <RodzicBottomNav />

      <Suspense fallback={null}>
        <ToastListener />
      </Suspense>
      <ServiceWorkerRegister />
      {/* Zachęta do instalacji PWA — na iPhone bez instalacji push w ogóle nie działa. */}
      <PWAInstallPrompt wariant="rodzic" />
    </div>
  );
}
