import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { BottomNav } from '@/components/BottomNav';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getAuthUser } from '@/lib/auth';
import { getActiveDruzyna, isParentOnly } from '@/lib/druzyny';
import { daneProfilu } from '@/lib/profil';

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

  // Karta użytkownika w pasku bocznym (`BottomNav`, od `md`). Oba wywołania
  // są `cache()`-owane per request: `getActiveDruzyna()` korzysta z tych
  // samych zapytań co strony (`getDruzyny()`), a `getAuthUser()` weryfikuje
  // JWT lokalnie — layout nie dokłada więc dodatkowych rund do bazy.
  const [user, activeDruzyna] = await Promise.all([getAuthUser(), getActiveDruzyna()]);
  const { imie, nazwisko } = daneProfilu(user?.user_metadata);

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-surface-0">
      <AppBackground />
      <BottomNav
        uzytkownik={{
          imie,
          nazwisko,
          email: user?.email ?? null,
          rola: activeDruzyna?.rola ?? null,
        }}
      />

      {/* 
        md:pl-64 - tylko na desktopie robi miejsce na menu boczne.
        pb - na telefonie robi miejsce na pływającą kapsułę nawigacji
        (~74 px z marginesem 12 px + safe area). Sam padding `<main>` ma
        `6rem` (96 px), a wewnętrzny kontener dokłada `pb-4` (16 px), więc
        ostatnia karta kończy się 112 px (pb-28) nad dolną krawędzią —
        z wyraźnym prześwitem nad paskiem, także gdy nad nim stoi FAB.
        overflow-x-clip - żaden ekran nie może „pływać” w poziomie.
        w-full - wymusza pełną szerokość.
      */}
      <main className="relative z-10 w-full flex-1 md:pl-64 pb-[calc(6rem_+var(--safe-bottom))] md:pb-8">
        <div className="w-full px-4 pb-4 pt-[max(1rem,var(--safe-top))] md:p-6">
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