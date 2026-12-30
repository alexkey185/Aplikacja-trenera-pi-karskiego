import type { Metadata } from 'next';
import { SygnetTalent } from '@/components/SygnetTalent';
import { WordmarkTalent } from '@/components/WordmarkTalent';
import { SKRYPT_PRZEKIEROWANIA_STARTU } from '@/lib/start-cel';

/**
 * Przejście z /start na Pulpit — NATYCHMIAST po pierwszym malowaniu splashu.
 *
 * Wcześniej robił to komponent kliencki (`StartRedirect` + `router.replace`
 * w `useEffect`), czyli przekierowanie mogło wystartować DOPIERO po pobraniu
 * ~190 kB JS i hydratacji Reacta. Na LTE to ~330 ms stania na splashu
 * (pomiar: /start → Pulpit 1419 ms, a bezpośrednio /dashboard 1092 ms).
 *
 * Ten skrypt nie potrzebuje Reacta: czeka tylko na sparsowanie HTML
 * (`DOMContentLoaded`) i dwie klatki malowania (żeby splash zdążył się
 * pokazać — to jest moment marki), a potem robi pełne przejście na Pulpit.
 * Serwerowy HTML `/dashboard` ma nagłówek i dane w środku, więc przeglądarka
 * maluje prawdziwy ekran szybciej, niż gdyby czekała na hydratację shella.
 *
 * Dlaczego nie `router.replace`: App Router istnieje dopiero po hydratacji,
 * a hydratacja jest tu jedynym kosztem, który chcemy pominąć.
 *
 * Chunk frameworka i tak jest w cache HTTP (`immutable`), więc pełne
 * przejście nie pobiera go drugi raz.
 *
 * Warunki brzegowe:
 *  - `readyState === 'complete'` (np. powrót z bfcache) — nie czekamy na nic,
 *  - `pathname` inny niż `/start` — React zdążył już nawigować, nie ruszamy,
 *  - brak JS — `<noscript>` niżej daje zwykły link do pulpitu.
 *
 * Cel przejścia pochodzi z nieczułego ciasteczka `talent_last_panel`
 * (`lib/start-cel.ts`): rodzic trafia od razu na `/rodzic`, zamiast płacić za
 * `307 /dashboard → /rodzic`. To wyłącznie podpowiedź — uprawnienia nadal
 * egzekwuje serwer i RLS (bez sesji `/rodzic` odbija na logowanie).
 */
const PRZEKIEROWANIE_DO_PULPITU = SKRYPT_PRZEKIEROWANIA_STARTU;

/**
 * Statyczny "app shell" fallbacku startu PWA (/start).
 *
 * Manifest startuje bezpośrednio z /dashboard (Opcja A), więc ta trasa nie jest
 * już pierwszym ekranem instalowanej aplikacji. Zostaje jako lekki, statyczny
 * fallback dla starych ikon, linków i cache Service Workera — nadal maluje się
 * natychmiast z CDN i przechodzi dalej inline skryptem.
 *
 * Dlaczego była potrzebna: /dashboard jest trasą dynamiczną (force-dynamic +
 * Supabase), więc po dłuższym uśpieniu telefonu pierwsze wejście musi obudzić
 * funkcję na Vercelu, odświeżyć wygasły token i wykonać zapytania do bazy — do
 * pierwszego bajtu mijało kilka sekund, a użytkownik widział tylko ciemny splash.
 *
 * Ta trasa jest prerenderowana do statycznego HTML (CDN + cache Service Workera),
 * więc maluje się natychmiast, a dopiero potem przechodzimy do /dashboard.
 *
 * Branding: zamiast ikony z biblioteki (wyglądała jak placeholder) stoi tu
 * prawdziwy sygnet `t.` (`SygnetTalent`) i wordmark marki (`WordmarkTalent`) —
 * grube, ciasno zestawione litery z wypalonymi krzywymi SVG, więc znak maluje
 * się z pierwszą klatką i nie czeka na plik fontu ani na sieć.
 *
 * Sygnet jest tym samym wektorem co ikona aplikacji (wariant C), więc przejście
 * „ikona na ekranie głównym → splash → Pulpit” nie zmienia logo. Tło splashu
 * (`bg-surface-0`) jest jasne w domyślnym motywie i zbiega się z białym
 * `background_color` w manifeście — systemowy splash Androida nie mignie już
 * ciemną płachtą przed jasnym pulpitem. W ciemnym motywie kafelek i tło
 * schodzą razem z tokenami.
 */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Talent.',
  description: 'Twoja drużyna, Twoje zasady',
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-surface-0 px-6">
      <div className="flex flex-col items-center">
        {/* Kafelek = ikona aplikacji: biały w jasnym motywie (jak ikona
            w wariancie C), granatowy w ciemnym — ramka `border-line` oddziela
            białe tło od jasnego splashu. */}
        <div className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-line bg-surface-1 shadow-lg">
          <SygnetTalent className="w-24" />
        </div>

        <div className="mt-6">
          <WordmarkTalent />
        </div>

        <div className="mt-7 flex items-center gap-1.5" aria-hidden="true">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:0ms]" />
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:120ms]" />
          <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-bounce [animation-delay:240ms]" />
        </div>

        <p className="sr-only" role="status">
          Ładowanie aplikacji…
        </p>
      </div>

      {/* Skrypt na końcu treści: HTML splashu jest już sparsowany, więc napis
          jest w drzewie dokumentu, zanim padnie decyzja o przejściu. */}
      <script dangerouslySetInnerHTML={{ __html: PRZEKIEROWANIE_DO_PULPITU }} />

      <noscript>
        <a
          href="/dashboard"
          className="mt-8 text-sm font-semibold text-ok underline"
        >
          Przejdź do aplikacji
        </a>
      </noscript>
    </main>
  );
}

