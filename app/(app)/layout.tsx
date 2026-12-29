import { Suspense } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { BottomNav } from '@/components/BottomNav';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { ZapiszOstatniPanel } from '@/components/ZapiszOstatniPanel';
import { getAuthUser } from '@/lib/auth';
import { getDevice } from '@/lib/device';
import { getActiveDruzyna, getDruzyny, isParentOnly } from '@/lib/druzyny';
import { daneProfilu } from '@/lib/profil';
import { NAGLOWEK_WARMUP_WEWNETRZNY, czyWartoscWarmup } from '@/lib/warmup';

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Warmup z crona (`proxy.ts` ustawia nagłówek dopiero po weryfikacji
  // `x-warmup-key`): layout NIE dotyka sesji ani bazy, tylko przepuszcza
  // lekką treść strony. Bez tego `/dashboard` z crona dostawałby `307` na
  // logowanie i funkcja w ogóle nie zdążyłaby się rozgrzać.
  if (czyWartoscWarmup((await headers()).get(NAGLOWEK_WARMUP_WEWNETRZNY))) {
    return <div className="min-h-dvh w-full bg-surface-0">{children}</div>;
  }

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
  const [user, activeDruzyna, device, druzyny] = await Promise.all([
    getAuthUser(),
    getActiveDruzyna(),
    getDevice(),
    getDruzyny(),
  ]);
  const { imie, nazwisko } = daneProfilu(user?.user_metadata);

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-surface-0">
      <AppBackground />
      <BottomNav
        platforma={device}
        pokazKlub={druzyny.some((druzyna) => druzyna.rola === 'admin')}
        uzytkownik={{
          imie,
          nazwisko,
          email: user?.email ?? null,
          rola: activeDruzyna?.rola ?? null,
        }}
      />

      {/* 
        md:pl-64 - tylko na desktopie robi miejsce na menu boczne.
        pb - na telefonie robi miejsce na szklaną kapsułę nawigacji
        (48 px pozycji + `p-1.5` 12 px + ramka 2 px = 62 px) oraz na FAB
        (56 px wysokości, 10 px nad paskiem, czyli 72 px od dolnej krawędzi).
        Kapsuła stoi na `--nav-bottom` (`max(0px, var(--safe-bottom) - 12 px)`),
        więc na iPhonie (Home Indicator) schodzi 12 px w głąb strefy bezpiecznej,
        a padding `<main>` rośnie razem z safe area
        (`calc(8.5rem + var(--safe-bottom))`), żeby ostatnie karty przewijały
        się czysto nad paskiem bez zbędnej pustej luki.
        overflow-x-clip - żaden ekran nie może „pływać” w poziomie.
        w-full - wymusza pełną szerokość.
        Górny padding (`< md`) używa `max(1.25rem, var(--safe-top))`, więc wiersz
        `[Herb] Cześć, <Imię>` na mobilnym Pulpicie ma oddech od krawędzi ekranu
        i nie wchodzi pod notcha/Dynamic Island; od `md` działa `p-6`.
      */}
      <main className="relative z-10 w-full flex-1 pb-[calc(8.5rem_+_var(--safe-bottom))] md:pl-64 md:pb-8">
        <div className="w-full px-4 pb-4 pt-[max(1.25rem,var(--safe-top))] md:p-6">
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
      {/* Nieczuła wskazówka ostatniego panelu dla przekierowania ze `/start`
          (rodzic nie płaci wtedy za `307 /dashboard → /rodzic`). */}
      <ZapiszOstatniPanel />
    </div>
  );
}