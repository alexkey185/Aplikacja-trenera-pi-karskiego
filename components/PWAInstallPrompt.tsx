'use client';

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Download, X, Share, Plus } from 'lucide-react';

import { useMounted } from '@/lib/use-mounted';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'pwa_install_dismissed_at';
const VISITS_KEY = 'pwa_visit_count';
/**
 * Rodzic dostaje kartę już przy pierwszym wejściu w panel: przychodzi z linku
 * zaproszenia i właśnie wtedy ma motywację. Na iPhone bez instalacji push
 * w ogóle nie działa, więc czekanie na drugą wizytę znaczy „może nigdy”.
 * Trener pracuje w aplikacji codziennie — jemu karta może poczekać.
 */
const PROG_ODWIEDZIN: Record<'trener' | 'rodzic', number> = { trener: 2, rodzic: 1 };
const DISMISS_COOLDOWN_DAYS = 30;

function getVisitCount(): number {
  try {
    return parseInt(localStorage.getItem(VISITS_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function isDismissedRecently(): boolean {
  try {
    const at = localStorage.getItem(DISMISS_KEY);
    if (!at) return false;
    const days = (Date.now() - parseInt(at, 10)) / (1000 * 60 * 60 * 24);
    return days < DISMISS_COOLDOWN_DAYS;
  } catch {
    return false;
  }
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  return (
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  );
}

type StanInstalacji = {
  prompt: BeforeInstallPromptEvent | null;
  odwiedziny: number;
};

const STAN_POCZATKOWY: StanInstalacji = { prompt: null, odwiedziny: 0 };

let stanInstalacji: StanInstalacji = STAN_POCZATKOWY;
let podlaczono = false;
const subskrybenci = new Set<() => void>();

function emituj() {
  for (const s of subskrybenci) s();
}

function zapisz(zmiana: Partial<StanInstalacji>) {
  stanInstalacji = { ...stanInstalacji, ...zmiana };
  emituj();
}

/**
 * Licznik odwiedzin i `beforeinstallprompt` to stan zewnętrzny (localStorage +
 * API przeglądarki), więc trzymamy go poza Reactem i wystawiamy przez
 * `useSyncExternalStore` — bez `setState` synchronicznego w efekcie.
 */
function subskrybuj(cb: () => void) {
  subskrybenci.add(cb);

  if (!podlaczono && typeof window !== 'undefined') {
    podlaczono = true;

    const odwiedziny = getVisitCount() + 1;
    try {
      localStorage.setItem(VISITS_KEY, String(odwiedziny));
    } catch {}
    stanInstalacji = { ...stanInstalacji, odwiedziny };

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      zapisz({ prompt: e as BeforeInstallPromptEvent });
    });
  }

  return () => {
    subskrybenci.delete(cb);
  };
}

export function PWAInstallPrompt({ wariant = 'trener' }: { wariant?: 'trener' | 'rodzic' }) {
  const mounted = useMounted();
  const [ukryty, setUkryty] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);
  const stan = useSyncExternalStore(subskrybuj, () => stanInstalacji, () => STAN_POCZATKOWY);

  useEffect(() => {
    const handler = () => {
      setUkryty(true);
      try {
        localStorage.removeItem(DISMISS_KEY);
      } catch {}
    };
    window.addEventListener('appinstalled', handler);
    return () => window.removeEventListener('appinstalled', handler);
  }, []);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setUkryty(true);
  }, []);

  const handleInstall = useCallback(async () => {
    if (isIOS()) {
      setShowIOSInstructions(true);
      return;
    }
    if (!stan.prompt) return;
    await stan.prompt.prompt();
    const { outcome } = await stan.prompt.userChoice;
    if (outcome === 'accepted') {
      setUkryty(true);
    } else {
      handleDismiss();
    }
  }, [stan.prompt, handleDismiss]);

  // Wszystkie warunki są odczytywane w trakcie renderu — po hydratacji
  // (`mounted`) i tylko w produkcji, tak jak wcześniej w efekcie.
  const visible =
    mounted &&
    !ukryty &&
    process.env.NODE_ENV === 'production' &&
    stan.odwiedziny >= PROG_ODWIEDZIN[wariant] &&
    !isStandaloneMode() &&
    !isDismissedRecently() &&
    (isIOS() || stan.prompt !== null);

  if (!visible) return null;

  // Pozycja zależy od layoutu: panel trenera ma sidebar (na desktopie
  // odsuwamy się od lewej krawędzi), panel rodzica nie ma nic po bokach,
  // więc karta siada w prawym dolnym rogu. Na telefonie w obu przypadkach
  // `bottom-24` trzyma ją nad dolną nawigacją.
  const pozycja =
    wariant === 'rodzic'
      ? 'bottom-24 left-4 right-4 md:bottom-6 md:left-auto md:right-6 md:w-80'
      : 'bottom-24 left-4 right-20 md:bottom-6 md:left-[16.5rem] md:right-auto md:w-80';

  return (
    <div className={`fixed z-40 ${pozycja} animate-fadeIn`}>
      <div className="relative bg-surface-1/95 backdrop-blur-xl border border-green-400/40 rounded-2xl p-4 shadow-2xl shadow-black/60">
        <button
          onClick={handleDismiss}
          aria-label="Zamknij"
          className="absolute top-2 right-2 w-6 h-6 rounded-lg hover:bg-overlay-2 flex items-center justify-center text-fg-faint hover:text-fg transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {!showIOSInstructions ? (
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-400 to-green-700 flex items-center justify-center flex-shrink-0 shadow-lg shadow-green-500/30">
              <Download className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
            <div className="flex-1 min-w-0 pr-5">
              <div className="font-bold text-fg text-sm">Zainstaluj Talent</div>
              <div className="text-xs text-fg-muted mt-1 leading-relaxed">
                Szybki dostęp z ekranu głównego. Działa jak natywna aplikacja.
              </div>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleInstall}
                  className="flex-1 bg-gradient-to-br from-green-500 to-green-600 hover:from-green-400 hover:to-green-500 text-fg font-bold text-xs py-2 rounded-lg transition-all hover:shadow-lg hover:shadow-green-500/40"
                >
                  Zainstaluj
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-3 bg-overlay-1 hover:bg-overlay-2 border border-line text-fg-soft hover:text-fg text-xs font-semibold py-2 rounded-lg transition-all"
                >
                  Nie teraz
                </button>
              </div>
              {/* Pełna instrukcja per platforma — przydaje się, gdy systemowe
                  okienko nie wyskoczy (np. Firefox albo już zainstalowane). */}
              <Link
                href="/instalacja"
                className="mt-2 inline-block text-[11px] font-semibold text-ok-strong hover:underline"
              >
                Jak to zrobić krok po kroku
              </Link>
            </div>
          </div>
        ) : (
          <div>
            <div className="font-bold text-fg text-sm mb-3 pr-5">
              Zainstaluj na iPhone
            </div>
            <ol className="space-y-2.5 text-xs text-fg-soft">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-overlay-2 flex items-center justify-center text-[10px] font-bold text-fg flex-shrink-0">
                  1
                </span>
                <span>
                  Kliknij{' '}
                  <Share className="w-3.5 h-3.5 inline text-ok mx-0.5" />{' '}
                  <strong className="text-fg">Udostępnij</strong> na dole Safari
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-overlay-2 flex items-center justify-center text-[10px] font-bold text-fg flex-shrink-0">
                  2
                </span>
                <span>
                  Wybierz <Plus className="w-3.5 h-3.5 inline text-ok mx-0.5" />{' '}
                  <strong className="text-fg">Dodaj do ekranu początkowego</strong>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-overlay-2 flex items-center justify-center text-[10px] font-bold text-fg flex-shrink-0">
                  3
                </span>
                <span>
                  Kliknij <strong className="text-fg">Dodaj</strong> w prawym górnym rogu
                </span>
              </li>
            </ol>
            <button
              onClick={handleDismiss}
              className="w-full mt-4 bg-overlay-1 hover:bg-overlay-2 border border-line text-fg-soft hover:text-fg text-xs font-semibold py-2 rounded-lg transition-all"
            >
              Rozumiem
            </button>
            <Link
              href="/instalacja"
              className="mt-2 block text-center text-[11px] font-semibold text-ok-strong hover:underline"
            >
              Otwórz pełną instrukcję
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}