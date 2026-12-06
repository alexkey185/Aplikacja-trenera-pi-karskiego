import { Suspense } from 'react';
import { Toaster } from 'sonner';
import { AppBackground } from '@/components/AppBackground';
import { BottomNav } from '@/components/BottomNav';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-[#020617] flex flex-col">
      <AppBackground />
      <BottomNav />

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

      {/* Toaster musi być zamontowany globalnie — toast() jest wołany z wielu ekranów. */}
      <Toaster position="top-center" richColors />
      {/* ToastListener czyta ?toast= z URL (useSearchParams wymaga Suspense). */}
      <Suspense fallback={null}>
        <ToastListener />
      </Suspense>
      {/* Rejestracja Service Workera (offline + szybsze powroty) i zachęta do instalacji PWA. */}
      <ServiceWorkerRegister />
      <PWAInstallPrompt />
    </div>
  );
}