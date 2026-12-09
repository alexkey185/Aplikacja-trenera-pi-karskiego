import type { Metadata } from 'next';
import { WordmarkTalent } from '@/components/WordmarkTalent';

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
 */
const PRZEKIEROWANIE_DO_PULPITU = `(function(){function idz(){if(location.pathname!==('/start'))return;location.replace('/dashboard');}function start(){requestAnimationFrame(function(){requestAnimationFrame(idz);});}if(document.readyState==='complete'){start();}else{document.addEventListener('DOMContentLoaded',start,{once:true});}})();`;

/**
 * Statyczny "app shell" — wejście do aplikacji dla ikon PWA zainstalowanych
 * PRZED zmianą z 2026-12-08 (manifest: `start_url = /dashboard`).
 *
 * Nowe instalacje otwierają Pulpit bezpośrednio, bo splash to dodatkowy
 * dokument: TTFB + transfer HTML + parse, zanim wystartuje prawdziwy ekran
 * (na LTE ~150–250 ms czystej straty). Ta trasa zostaje jednak w spokoju —
 * `start_url` z manifestu jest zapisane w zainstalowanej ikonie i przeglądarka
 * nie podmienia go u wszystkich od razu, więc stara ikona musi tu nadal dostać
 * to samo, natychmiastowe przejście, a nie biały ekran.
 *
 * Dlaczego splash w ogóle istniał: /dashboard jest trasą dynamiczną
 * (force-dynamic + Supabase), więc po dłuższym uśpieniu telefonu pierwsze
 * wejście musi obudzić funkcję na Vercelu, odświeżyć wygasły token i wykonać
 * zapytania do bazy — do pierwszego bajtu mijało kilka sekund, a użytkownik
 * widział tylko ciemny ekran.
 *
 * Ta trasa jest prerenderowana do statycznego HTML (CDN + cache Service Workera),
 * więc maluje się natychmiast, a dopiero potem przechodzimy do /dashboard.
 *
 * Branding: zamiast ikony z biblioteki (wyglądała jak placeholder) stoi tu
 * prawdziwy wordmark marki (`WordmarkTalent`) — grube, ciasno zestawione
 * litery z wypalonymi krzywymi SVG, więc napis maluje się z pierwszą klatką
 * i nie czeka na plik fontu ani na sieć.
 */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Talent - Aplikacja Trenera',
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-surface-0 px-6">
      <div className="flex flex-col items-center">
        <WordmarkTalent />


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

