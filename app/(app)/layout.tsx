import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { BottomNav } from '@/components/BottomNav';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { getAuthUser } from '@/lib/auth';
import { getDevice } from '@/lib/device';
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
  // `device` decyduje o wariancie mobilnej nawigacji (Android vs iOS) — ten
  // sam cookie czyta `dashboard/page.tsx` i `getDevice()`.
  const [user, activeDruzyna, device] = await Promise.all([
    getAuthUser(),
    getActiveDruzyna(),
    getDevice(),
  ]);
  const { imie, nazwisko } = daneProfilu(user?.user_metadata);

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-surface-0">
      <AppBackground />
      <BottomNav
        platforma={device}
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
        (56 px wysokości: pozycja 46 px + `p-1` 8 px + ramka 2 px, plus
        8 px marginesu) oraz na FAB (48 px wysokości i 12 px odstępu nad
        paskiem, czyli 124 px od dołu bez safe area). Sam padding `<main>`
        ma `7.5rem` (120 px) + safe area, a wewnętrzny kontener dokłada
        `pb-4` (16 px), więc ostatnia karta kończy się 136 px nad dolną
        krawędzią — 12 px ponad górną krawędzią FAB-a i z zapasem nad paskiem.
        overflow-x-clip - żaden ekran nie może „pływać” w poziomie.
        w-full - wymusza pełną szerokość.
      */}
      <main className="relative z-10 w-full flex-1 md:pl-64 pb-[calc(7.5rem_+var(--safe-bottom))] md:pb-8">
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