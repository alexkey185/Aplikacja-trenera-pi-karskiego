import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { PanelTreneraLink } from '@/components/PanelTreneraLink';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { RodzicBottomNav } from '@/components/RodzicBottomNav';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getAuthUserId } from '@/lib/auth';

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

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-surface-0">
      <AppBackground />

      {/*
        Logo | nawigacja rodzica (od `md`) | skrót do panelu trenera.

        Na telefonie pigułki nawigacji znikają, bo ich miejsce zajmuje
        `RodzicBottomNav` — trzy pozycje z celem dotyku 48 px zamiast linków
        wielkości 28 px wpakowanych w nagłówek. W nagłówku zostaje logo
        i opcjonalny skrót do panelu trenera (sama ikona, nazwę trzyma
        `aria-label`). Wylogowanie mieszka w `/rodzic/ustawienia` — ikona
        w prawym górnym rogu stała obok logo na wyciągnięcie palca i kończyła
        sesję przy przypadkowym dotknięciu.
      */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 pt-[calc(1.25rem_+_var(--safe-top))] md:px-6">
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
          {/*
            Skrót do panelu trenera dogrywa się po nagłówku: `getDruzyny()`
            potrzebuje rundy do bazy, a nagłówek i treść panelu nie muszą na
            nią czekać (szczegóły w `PanelTreneraLink`).
          */}
          <Suspense fallback={null}>
            <PanelTreneraLink />
          </Suspense>
        </div>
      </header>

      {/* Pływająca kapsuła nawigacji ma 62 px wysokości i leży przy samej
          dolnej krawędzi + safe area. Padding `<main>` 5rem (80 px) + `p-4`
          (16 px) na wewnętrznym kontenerze zostawia 34 px prześwitu nad jej
          górną krawędzią. `overflow-x-clip` na wrapperze wyżej blokuje
          poziome „pływanie” strony. */}
      <main className="relative z-10 w-full flex-1 pb-[calc(5rem_+_var(--safe-bottom))] md:pb-10">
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
