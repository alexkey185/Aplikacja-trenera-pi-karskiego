'use client';

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { X, Share, Plus } from 'lucide-react';

import { useMounted } from '@/lib/use-mounted';
import { useInstallPrompt } from '@/lib/install-prompt';
import {
  DNI_ODROCZENIA,
  ETYKIETA_INSTALUJ,
  ETYKIETA_NIE_TERAZ,
  ETYKIETA_PELNEJ_INSTRUKCJI,
  ETYKIETA_ROZUMIEM,
  KLASY_KARTY,
  KLASY_RZEDU_PRZYCISKOW,
  KLASY_ZAMKNIECIA,
  OPIS_KARTY,
  TYTUL_KARTY,
  czyPokazacKarteInstalacji,
  type WariantKartyInstalacji,
} from '@/lib/pwa-karta';

const DISMISS_KEY = 'pwa_install_dismissed_at';
const VISITS_KEY = 'pwa_visit_count';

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
    return days < DNI_ODROCZENIA;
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

type StanOdwiedzin = number;

let liczbaOdwiedzin: StanOdwiedzin = 0;
let policzonoOdwiedziny = false;
const subskrybenciOdwiedzin = new Set<() => void>();

/**
 * Licznik odwiedzin to stan zewnętrzny (localStorage), więc trzymamy go poza
 * Reactem i wystawiamy przez `useSyncExternalStore` — bez `setState`
 * synchronicznego w efekcie. Samo `beforeinstallprompt` obsługuje teraz
 * wspólny `useInstallPrompt()` (patrz `lib/install-prompt.ts`).
 */
function subskrybujOdwiedziny(cb: () => void) {
  subskrybenciOdwiedzin.add(cb);

  if (!policzonoOdwiedziny && typeof window !== 'undefined') {
    policzonoOdwiedziny = true;
    liczbaOdwiedzin = getVisitCount() + 1;
    try {
      localStorage.setItem(VISITS_KEY, String(liczbaOdwiedzin));
    } catch {}
  }

  return () => {
    subskrybenciOdwiedzin.delete(cb);
  };
}

function odwiedzinySnapshot(): StanOdwiedzin {
  return liczbaOdwiedzin;
}

function odwiedzinySerwer(): StanOdwiedzin {
  return 0;
}

export function PWAInstallPrompt({ wariant = 'trener' }: { wariant?: WariantKartyInstalacji }) {
  const mounted = useMounted();
  const { promptEvent, zainstalowano, zainstaluj } = useInstallPrompt();
  const odwiedziny = useSyncExternalStore(
    subskrybujOdwiedziny,
    odwiedzinySnapshot,
    odwiedzinySerwer,
  );
  const [ukryty, setUkryty] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);

  // Po instalacji czyścimy też znacznik „Nie teraz” — inaczej po ewentualnym
  // odinstalowaniu karta wracałaby dopiero po 30 dniach. Reakcję na
  // `appinstalled` / `talent:app-installed` trzyma wspólny hook.
  useEffect(() => {
    if (!zainstalowano) return;
    try {
      localStorage.removeItem(DISMISS_KEY);
    } catch {}
  }, [zainstalowano]);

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
    const wynik = await zainstaluj();
    if (wynik === 'dismissed') {
      handleDismiss();
    }
  }, [zainstaluj, handleDismiss]);

  // Wszystkie warunki są odczytywane w trakcie renderu — po hydratacji
  // (`mounted`) i tylko w produkcji. Samą decyzję podejmuje `lib/pwa-karta`,
  // żeby progi odwiedzin i wyjątki (iOS, standalone) miały testy jednostkowe.
  const visible = czyPokazacKarteInstalacji({
    zamontowany: mounted,
    ukryty,
    zainstalowano,
    produkcja: process.env.NODE_ENV === 'production',
    odwiedziny,
    standalone: isStandaloneMode(),
    odrzucona: isDismissedRecently(),
    ios: isIOS(),
    maPrompt: promptEvent !== null,
    wariant,
  });

  if (!visible) return null;

  return (
    <KartaInstalacji
      iosKroki={showIOSInstructions}
      onInstall={handleInstall}
      onDismiss={handleDismiss}
    />
  );
}

/**
 * Sam wygląd karty. Wydzielony od logiki, bo to on zbiera wszystkie poprawki
 * mobilne:
 *
 *  - pełna szerokość na telefonie (`inset-x-3`) i odstęp nad `BottomNav`,
 *  - **nieprzezroczyste** tło `bg-surface-1` — wcześniej `/95` + blur
 *    przepuszczało wykresy spod spodu,
 *  - dwa wiersze: ikona + tytuł, a pod nimi przyciski w pełnej szerokości
 *    (wąska kolumna po prawej łamała „Nie teraz” na 360 px),
 *  - ten sam układ dla iOS (kroki Safari) i Androida (systemowe okienko).
 */
function KartaInstalacji({
  iosKroki,
  onInstall,
  onDismiss,
}: {
  iosKroki: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Instalacja aplikacji"
      className={`${KLASY_KARTY} animate-fadeIn`}
    >
      <div className="relative rounded-2xl border border-line bg-surface-1 p-4 shadow-2xl">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Zamknij"
          className={KLASY_ZAMKNIECIA}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          {/* Miniatura to prawdziwa ikona aplikacji (sygnet `t.` na ciemnym
              kaflu marki) — ta sama, którą system wstawi na ekran główny.
              Ramka `border-line` odcina kafel od karty `bg-surface-1` w obu
              motywach: w jasnym od białej karty, w ciemnym od granatowej. */}
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-1">
            {/* Ikona to SVG z `public/` — zwykły <img> nie przechodzi przez
                optymalizator Nexta i nie wymaga `dangerouslyAllowSVG`. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon.svg"
              alt=""
              width={44}
              height={44}
              className="block h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 pr-12">
            <p className="text-sm font-bold leading-tight text-fg">{TYTUL_KARTY}</p>
            <p className="mt-1 text-xs leading-relaxed text-fg-muted">{OPIS_KARTY}</p>
          </div>
        </div>

        {iosKroki ? (
          <>
            <p className="mt-4 text-xs font-semibold text-fg">
              Na iPhone dodasz aplikację w trzech krokach:
            </p>
            <ol className="mt-2 space-y-2.5 text-xs text-fg-soft">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[10px] font-bold text-fg">
                  1
                </span>
                <span>
                  Kliknij <Share className="mx-0.5 inline h-3.5 w-3.5 text-ok" />{' '}
                  <strong className="text-fg">Udostępnij</strong> na dole Safari
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[10px] font-bold text-fg">
                  2
                </span>
                <span>
                  Wybierz <Plus className="mx-0.5 inline h-3.5 w-3.5 text-ok" />{' '}
                  <strong className="text-fg">Dodaj do ekranu początkowego</strong>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[10px] font-bold text-fg">
                  3
                </span>
                <span>
                  Kliknij <strong className="text-fg">Dodaj</strong> w prawym górnym rogu
                </span>
              </li>
            </ol>
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[44px] flex-1 whitespace-nowrap rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
              >
                {ETYKIETA_ROZUMIEM}
              </button>
            </div>
          </>
        ) : (
          <div className={KLASY_RZEDU_PRZYCISKOW}>
            <button
              type="button"
              onClick={onInstall}
              className="min-h-[44px] flex-1 whitespace-nowrap rounded-xl bg-ok-solid px-4 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
            >
              {ETYKIETA_INSTALUJ}
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[44px] whitespace-nowrap rounded-xl border border-line bg-surface-2 px-4 text-sm font-semibold text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
            >
              {ETYKIETA_NIE_TERAZ}
            </button>
          </div>
        )}

        {/* Pełna instrukcja per platforma — przydaje się, gdy systemowe okienko
            nie wyskoczy (np. Firefox) albo kroki Safari nie są oczywiste. */}
        <Link
          href="/instalacja"
          className="mt-2.5 block text-center text-xs font-semibold text-ok-strong hover:underline"
        >
          {ETYKIETA_PELNEJ_INSTRUKCJI}
        </Link>
      </div>
    </div>
  );
}
