import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { BottomNav } from '@/components/BottomNav';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getActiveDruzynaIdFast, isParentOnly } from '@/lib/druzyny';
import { getZgloszeniaDoDecyzjiCount } from '@/lib/powiadomienia-liczniki';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Rodzic nie ma dostępu do danych drużyny (RLS nie wpuści go do kadry,
  // statystyk ani kalendarza). Cały panel trenera przekierowujemy do /rodzic,
  // żeby nie pokazywać mu pustych/„zepsutych” ekranów.
  const tylkoRodzic = await isParentOnly();
  if (tylkoRodzic) redirect('/rodzic');

  // Plakietka „do decyzji” na Pulpicie — trener widzi zgłoszenia, nawet gdy
  // jest na innej zakładce.
  const oczekujace = await getActiveDruzynaIdFast().then((id) =>
    getZgloszeniaDoDecyzjiCount(id),
  );

  return (
    <div className="min-h-screen w-full bg-surface-0 flex flex-col">
      <AppBackground />
      <BottomNav pulpitBadge={oczekujace} />

      {/* 
        md:pl-64 - tylko na desktopie robi miejsce na menu boczne.
        pb-24 - na telefonie robi miejsce na dolny pasek, żeby nie zasłaniał treści.
        w-full - wymusza pełną szerokość.
      */}
      <main className="relative z-10 w-full flex-1 md:pl-64 pb-24 md:pb-0">
        <div className="w-full p-4 md:p-6">
          {children}
        </div>
      </main>

      {/* ToastListener czyta ?toast= z URL (useSearchParams wymaga Suspense).
          Sam <Toaster /> jest w root layoucie (app/layout.tsx). */}
      <Suspense fallback={null}>
        <ToastListener />
      </Suspense>
      {/* Rejestracja Service Workera (offline + szybsze powroty) i zachęta do instalacji PWA. */}
      <ServiceWorkerRegister />
      <PWAInstallPrompt />
    </div>
  );
}