// lib/install-prompt.ts
//
// Wspólne źródło `beforeinstallprompt` dla karty `PWAInstallPrompt`
// i strony `/instalacja`.
//
// Incydent (Android / Chrome): Chrome wysyła `beforeinstallprompt` **zanim**
// React skończy hydratację i zamontuje komponenty klienta. Zdarzenie jest
// jednorazowe — jeśli nikt go wtedy nie przechwyci, przycisk „Zainstaluj”
// nigdy się nie pojawia. Dlatego `app/layout.tsx` renderuje malutki skrypt
// inline, który słucha jeszcze przed hydratacją, robi `preventDefault()`,
// zapisuje zdarzenie w `window.__deferredInstallPrompt` i emituje własne
// `talent:install-prompt-ready`. `appinstalled` czyści zapis i emituje
// `talent:app-installed`.
//
// Ten moduł czyta ten zapis przy pierwszej subskrypcji i dalej trzyma stan
// w zewnętrznym magazynie (`useSyncExternalStore`) — tak samo jak reszta
// stanu przeglądarki w repozytorium, bez `setState` w efekcie.
//
// `utworzMagazynPromptu()` przyjmuje obiekt „okna” zamiast sięgać do
// globalnego `window`, więc logikę pokrywa `lib/install-prompt.test.ts`
// w środowisku Node (bez jsdom).

'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * `beforeinstallprompt` nie ma typu w lib.dom — deklarujemy minimalny
 * kontrakt, którego używamy. Zdarzenie jest jednorazowe: po `prompt()`
 * nie wolno wywołać go ponownie.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    /** Zdarzenie przechwycone przez skrypt w layoucie, przed hydratacją. */
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

/** Nazwy własnych zdarzeń — te same stringi są w skrypcie `app/layout.tsx`. */
export const ZDARZENIE_PROMPT_GOTOWY = 'talent:install-prompt-ready';
export const ZDARZENIE_ZAINSTALOWANO = 'talent:app-installed';

/** Wynik systemowego okienka; `null` = nie było czego wywołać. */
export type WynikInstalacji = 'accepted' | 'dismissed' | null;

export type StanInstallPrompt = {
  prompt: BeforeInstallPromptEvent | null;
  zainstalowano: boolean;
};

export const STAN_POCZATKOWY: StanInstallPrompt = {
  prompt: null,
  zainstalowano: false,
};

/**
 * Minimalny kontrakt `window`, którego potrzebuje magazyn. Dzięki temu testy
 * podstawiają własny obiekt nasłuchów zamiast globalnego DOM-u.
 */
export type OknoPromptu = {
  __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  addEventListener: (typ: string, sluchacz: (zdarzenie: Event) => void) => void;
};

export type MagazynPromptu = {
  subskrybuj: (cb: () => void) => () => void;
  getSnapshot: () => StanInstallPrompt;
  zainstaluj: () => Promise<WynikInstalacji>;
};


/**
 * Magazyn stanu instalacji dla jednego „okna”.
 *
 * Przy pierwszej subskrypcji od razu odczytuje `__deferredInstallPrompt`
 * (zdarzenie mogło przyjść przed hydratacją) i podpina nasłuchy:
 * standardowe `beforeinstallprompt`/`appinstalled` oraz własne
 * `talent:install-prompt-ready`/`talent:app-installed`.
 */
export function utworzMagazynPromptu(win: OknoPromptu): MagazynPromptu {
  let stan: StanInstallPrompt = { ...STAN_POCZATKOWY };
  const subskrybenci = new Set<() => void>();
  let podlaczono = false;

  const emituj = () => {
    for (const s of subskrybenci) s();
  };

  const zapisz = (zmiana: Partial<StanInstallPrompt>) => {
    stan = { ...stan, ...zmiana };
    emituj();
  };

  const podlacz = () => {
    if (podlaczono) return;
    podlaczono = true;

    // Zdarzenie z czasu przed hydratacją — skrypt w layoucie już je zapisał.
    const zapisany = win.__deferredInstallPrompt ?? null;
    if (zapisany) stan = { ...stan, prompt: zapisany };

    win.addEventListener('beforeinstallprompt', (zdarzenie) => {
      // Bez `preventDefault` Chrome pokazałby własne okienko w losowym
      // momencie; chcemy je tylko po kliknięciu w nasz przycisk.
      zdarzenie.preventDefault();
      const e = zdarzenie as BeforeInstallPromptEvent;
      win.__deferredInstallPrompt = e;
      zapisz({ prompt: e });
    });

    win.addEventListener(ZDARZENIE_PROMPT_GOTOWY, () => {
      const e = win.__deferredInstallPrompt ?? null;
      if (e && e !== stan.prompt) zapisz({ prompt: e });
    });

    const poInstalacji = () => {
      win.__deferredInstallPrompt = null;
      zapisz({ prompt: null, zainstalowano: true });
    };
    win.addEventListener('appinstalled', poInstalacji);
    win.addEventListener(ZDARZENIE_ZAINSTALOWANO, poInstalacji);
  };

  return {
    subskrybuj(cb) {
      podlacz();
      subskrybenci.add(cb);
      return () => {
        subskrybenci.delete(cb);
      };
    },
    getSnapshot: () => stan,
    async zainstaluj() {
      const zdarzenie = stan.prompt ?? win.__deferredInstallPrompt ?? null;
      if (!zdarzenie) return null;

      await zdarzenie.prompt();
      const { outcome } = await zdarzenie.userChoice;

      // `BeforeInstallPromptEvent` jest jednorazowe — po `prompt()` nie da się
      // go użyć ponownie, więc czyścimy referencję niezależnie od wyniku.
      win.__deferredInstallPrompt = null;
      zapisz({
        prompt: null,
        ...(outcome === 'accepted' ? { zainstalowano: true } : {}),
      });
      return outcome;
    },
  };
}

let magazyn: MagazynPromptu | null = null;

/** Jeden magazyn na dokument — karta w panelu i strona `/instalacja` widzą ten sam stan. */
function pobierzMagazyn(): MagazynPromptu {
  if (!magazyn) magazyn = utworzMagazynPromptu(window);
  return magazyn;
}

function subskrybuj(cb: () => void) {
  return pobierzMagazyn().subskrybuj(cb);
}

function getSnapshot(): StanInstallPrompt {
  if (typeof window === 'undefined') return STAN_POCZATKOWY;
  return pobierzMagazyn().getSnapshot();
}

function getServerSnapshot(): StanInstallPrompt {
  return STAN_POCZATKOWY;
}

/**
 * Stan instalacji PWA + akcja `zainstaluj()`.
 *
 * `zainstaluj()` zwraca wynik systemowego okienka (`accepted`/`dismissed`)
 * albo `null`, gdy przeglądarka nie udostępniła zdarzenia. Po wywołaniu
 * zdarzenie i stan są zerowane — kolejna instalacja wymaga nowego
 * `beforeinstallprompt` przy następnym wejściu.
 */
export function useInstallPrompt() {
  const stan = useSyncExternalStore(subskrybuj, getSnapshot, getServerSnapshot);

  const zainstaluj = useCallback((): Promise<WynikInstalacji> => {
    if (typeof window === 'undefined') return Promise.resolve(null);
    return pobierzMagazyn().zainstaluj();
  }, []);

  return {
    promptEvent: stan.prompt,
    zainstalowano: stan.zainstalowano,
    zainstaluj,
  };
}
