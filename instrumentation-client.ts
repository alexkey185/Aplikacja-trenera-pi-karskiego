/**
 * Sentry w przeglądarce — wczytywany DOPIERO wtedy, gdy strona jest gotowa
 * i nikt na nic nie czeka.
 *
 * Dlaczego nie statyczny `import * as Sentry`: SDK to ~124 kB po gzipie i przy
 * każdym zimnym wejściu leciał w krytycznej ścieżce (na LTE kilkaset ms,
 * zanim ekran da się w ogóle kliknąć), choć przy `tracesSampleRate = 0.05`
 * potrzebny jest dopiero wtedy, gdy coś się zepsuje.
 *
 * Kolejność pracy:
 *  1. Synchronicznie (przy ewaluacji tego modułu) podpinamy tanie nasłuchy
 *     `error` i `unhandledrejection` i zbieramy zdarzenia do bufora — błędy
 *     z pierwszych sekund życia strony nie giną.
 *  2. SDK dociągamy, gdy zwolni się pasmo. Sam `load` to za wcześnie: wypada
 *     dokładnie wtedy, gdy przeglądarka dociąga jeszcze dane ekranu (payload
 *     RSC, fonty, obrazki), więc 124 kB monitoringu odbierało pasmo temu, co
 *     użytkownik naprawdę widzi. Dlatego kolejność wyzwalaczy jest taka:
 *       • pierwszy błąd → SDK od razu (po to jest monitoring),
 *       • pierwsza interakcja (`pointerdown` / `keydown`) → SDK od razu, bo
 *         użytkownik już pracuje i pierwszy ekran ma za sobą,
 *       • inaczej `load` + 2,5 s, a potem `requestIdleCallback` (bezczynność
 *         wątku) z limitem 4 s,
 *       • twardy budzik 15 s po `DOMContentLoaded`, gdyby `load` nie przyszedł
 *         wcale (zawieszony request potrafi go wstrzymać na zawsze).
 *  3. Po wczytaniu wołamy `Sentry.init` i wysyłamy to, co wpadło do bufora.
 *
 * `instrumentation-client.ts` uruchamia się przed hydratacją, więc łapie też
 * błędy sprzed przejęcia strony przez Reacta — ta właściwość zostaje.
 */
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

type Sdk = typeof import('@sentry/nextjs');

/** Ile zdarzeń trzymamy, zanim SDK się wczyta (żeby bufor nie rósł w nieskończoność). */
const LIMIT_BUFORA = 20;

/**
 * Ile po `load` czekamy, zanim w ogóle zaczniemy dociągać SDK. `load` wypada
 * zwykle jeszcze w trakcie ściągania danych pierwszego ekranu, więc chwilę
 * po nim pasmo jest wciąż zajęte.
 */
const OPOZIENIE_PO_LOAD_MS = 2500;

/** Górny limit czekania na bezczynność wątku po tym opóźnieniu. */
const LIMIT_BEZCZYNNOSCI_MS = 4000;

/** Twarda gwarancja: SDK wczyta się nawet, jeśli `load` nigdy nie przyjdzie. */
const ZAPASOWY_BUDZIK_MS = 15000;

const bufor: unknown[] = [];
let sdk: Sdk | null = null;

function zapamietaj(blad: unknown) {
  if (bufor.length < LIMIT_BUFORA) bufor.push(blad);
}

function wczytajSdk() {
  if (sdk) return;

  void import('@sentry/nextjs')
    .then((Sentry) => {
      Sentry.init({
        dsn: DSN,
        environment:
          process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
        release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
        tracesSampleRate: 0.05,
        // Jak po stronie serwera: żadnych ciasteczek, nagłówków ani danych
        // użytkownika w zdarzeniach z przeglądarki (RODO + dane nieletnich).
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          urlQueryParams: false,
          httpBodies: [],
        },
        // Sesje i nagrania sesji są celowo wyłączone: to najbardziej
        // „prywatnościowa” część Sentry, a przy tej skali błędy + transakcje
        // w zupełności wystarczą.
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
      });

      sdk = Sentry;
      // Zdarzenia z pierwszych sekund (np. błąd hydratacji) lecą dopiero teraz.
      for (const blad of bufor.splice(0)) Sentry.captureException(blad);
    })
    .catch(() => {
      // Chunka z SDK mogło nie być (zerwane łącze, stary cache) — monitoring
      // nie jest wart psucia aplikacji, więc po prostu go nie ma.
    });
}

/**
 * Safari < 16.4 nie ma `requestIdleCallback` — wtedy po prostu czekamy timerem
 * o połowę krócej, niż wynosi limit bezczynności.
 */
type OknoBezczynnosci = Window & {
  requestIdleCallback?: (cb: () => void, opcje?: { timeout?: number }) => number;
};

function wczytajGdyBezczynne() {
  const okno = window as OknoBezczynnosci;

  if (typeof okno.requestIdleCallback === 'function') {
    okno.requestIdleCallback(() => wczytajSdk(), { timeout: LIMIT_BEZCZYNNOSCI_MS });
    return;
  }

  setTimeout(wczytajSdk, LIMIT_BEZCZYNNOSCI_MS / 2);
}

function zaplanujLeniweWczytanie() {
  setTimeout(wczytajGdyBezczynne, OPOZIENIE_PO_LOAD_MS);
}

if (DSN) {
  // Błąd to jedyny moment, w którym monitoring jest naprawdę potrzebny —
  // dlatego wtedy SDK dociągamy od razu, bez czekania na bezczynność.
  window.addEventListener('error', (event) => {
    zapamietaj(event.error ?? event.message);
    wczytajSdk();
  });
  window.addEventListener('unhandledrejection', (event) => {
    zapamietaj(event.reason);
    wczytajSdk();
  });

  // Pierwszy dotyk albo klawisz znaczy, że pierwszy ekran jest już za nami
  // i użytkownik zaczął pracę — wtedy SDK nie zabiera pasma niczemu, na co
  // jeszcze czeka.
  for (const zdarzenie of ['pointerdown', 'keydown'] as const) {
    window.addEventListener(zdarzenie, wczytajSdk, { once: true, passive: true });
  }

  if (document.readyState === 'complete') {
    zaplanujLeniweWczytanie();
  } else {
    window.addEventListener('load', zaplanujLeniweWczytanie, { once: true });
    // `load` czeka na obrazy i fonty, a na słabym łączu potrafi nie przyjść
    // wcale (zawieszony request). Ten budzik gwarantuje, że SDK i tak się
    // wczyta — nawet gdy wyzwalacze wyżej nigdy nie zadziałają.
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        setTimeout(wczytajSdk, ZAPASOWY_BUDZIK_MS);
      },
      { once: true },
    );
  }
}

/**
 * Next woła to przy każdym przejściu między trasami (spany nawigacji).
 * Przed wczytaniem SDK nie ma czym ich wysłać, więc są po prostu pomijane —
 * dzięki temu eksport zostaje synchroniczny, a na starcie nie ciągniemy SDK.
 */
export function onRouterTransitionStart(href: string, navigationType: string) {
  sdk?.captureRouterTransitionStart(href, navigationType);
}
