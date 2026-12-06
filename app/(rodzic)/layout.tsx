import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getAuthUserId } from '@/lib/auth';
import { getDruzyny } from '@/lib/druzyny';
import { getNoweDecyzjeCount } from '@/lib/powiadomienia-liczniki';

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

  const [druzyny, noweDecyzje] = await Promise.all([getDruzyny(), getNoweDecyzjeCount()]);
  const maPanelTrenera = druzyny.some((druzyna) => druzyna.rola !== 'rodzic');

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface-0">
      <AppBackground />

      <header className="relative z-10 flex items-center justify-between gap-3 px-4 pt-5 md:px-6">
        <Link href="/rodzic" className="text-3xl font-black tracking-tighter text-fg">
          talent<span className="text-ok">.</span>
        </Link>
        <div className="flex items-center gap-2">
          <nav
            aria-label="Nawigacja rodzica"
            className="flex items-center gap-1 rounded-xl border border-line bg-surface-1/70 p-1"
          >
            <Link
              href="/rodzic"
              className="relative rounded-lg px-2.5 py-1.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
            >
              Panel
              {noweDecyzje > 0 && (
                <span className="ml-1.5 inline-flex min-w-4 items-center justify-center rounded-full border border-yellow-400/40 bg-yellow-500/20 px-1 text-[10px] font-bold text-warn-soft">
                  {noweDecyzje}
                </span>
              )}
            </Link>
            <Link
              href="/rodzic/kalendarz"
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
            >
              Kalendarz
            </Link>
          </nav>
          {maPanelTrenera && (
            <Link
              href="/dashboard"
              className="rounded-xl border border-line bg-surface-1/70 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1"
            >
              Panel trenera
            </Link>
          )}
        </div>
      </header>

      <main className="relative z-10 w-full flex-1 pb-10">
        <div className="mx-auto w-full max-w-4xl p-4 md:p-6">{children}</div>
      </main>

      <Suspense fallback={null}>
        <ToastListener />
      </Suspense>
      <ServiceWorkerRegister />
    </div>
  );
}
