import { LadowanieMarki } from '@/components/LadowanieMarki';

/**
 * Fallback dla CAŁEJ sekcji (app) — trasy bez własnego `loading.tsx`
 * (np. /sezon, /druzyny, /ustawienia, /zawodnicy) pokazują szkielet
 * natychmiast po pierwszym bajcie, zamiast pustego, ciemnego ekranu.
 * Trasy z własnym loading.tsx nadal używają swoich wersji.
 *
 * Na telefonie szkielet zastępuje wordmark `talent.` (`LadowanieMarki`):
 * pulsujące klocki przy 360 px wypełniały cały ekran i czytało się to jak
 * zepsuty widok, a nie jak start aplikacji. Szkielet zostaje od `md`, gdzie
 * realnie pomaga — zapowiada układ kolumn, zanim przyjdą dane.
 */
export default function AppLoading() {
  return (
    <>
      <LadowanieMarki className="md:hidden" />

      <div className="relative hidden w-full max-w-2xl overflow-hidden md:block">
        <header className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-2/70 animate-pulse" />
              <div>
                <div className="w-32 h-6 rounded-lg bg-surface-2/70 animate-pulse mb-2" />
                <div className="w-24 h-3 rounded bg-surface-2/50 animate-pulse" />
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-surface-2/70 animate-pulse" />
          </div>
        </header>

        <div className="space-y-3">
          <div className="h-24 rounded-2xl bg-surface-1/70 border border-line animate-pulse" />
          <div className="h-24 rounded-2xl bg-surface-1/70 border border-line animate-pulse [animation-delay:80ms]" />
          <div className="h-24 rounded-2xl bg-surface-1/70 border border-line animate-pulse [animation-delay:160ms]" />
        </div>

        <p className="sr-only" role="status">
          Ładowanie…
        </p>
      </div>
    </>
  );
}
