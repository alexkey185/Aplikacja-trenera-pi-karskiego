/**
 * Sentry w przeglądarce — wczytywany DOPIERO w wolnej chwili po starcie.
 *
 * Dlaczego nie statyczny `import * as Sentry`: SDK to ~133 kB po gzipie i przy
 * każdym zimnym wejściu leciał w krytycznej ścieżce (na LTE kilkaset ms,
 * zanim ekran da się w ogóle kliknąć), choć przy `tracesSampleRate = 0.05`
 * potrzebny jest dopiero wtedy, gdy coś się zepsuje.
 *
 * Kolejność pracy:
 *  1. Synchronicznie (przy ewaluacji tego modułu) podpinamy tanie nasłuchy
 *     `error` i `unhandledrejection` i zbieramy zdarzenia do bufora — błędy
 *     z pierwszych sekund życia strony nie giną.
 *  2. W pierwszej wolnej chwili dociągamy chunk z SDK, wołamy `Sentry.init`
 *     i wysyłamy to, co zdążyło wpaść do bufora.
 *
 * Punkt 2 celowo NIE wisi już na `load`: `load` czeka na obrazy i fonty, więc
 * na LTE SDK startował w kilka sekund po tym, jak trener zdążył tapnąć w dolną
 * nawigację — parsowanie 133 kB blokowało wtedy główny wątek dokładnie w chwili
 * pierwszego kliknięcia (objaw z telefonu: „Pulpit widać, ale Kadra reaguje
 * dopiero po kilku tapnięciach”). `requestIdleCallback` zgłasza się, gdy wątek
 * jest wolny, a `timeout` (3,5 s) gwarantuje, że monitoring i tak wystartuje,
 * nawet gdy strona jest stale zajęta. Safari bez `requestIdleCallback` dostaje
 * ten sam limit czasu przez `setTimeout`.
 *
 * `instrumentation-client.ts` uruchamia się przed hydratacją, więc łapie też
 * błędy sprzed przejęcia strony przez Reacta — ta właściwość zostaje.
 */
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

type Sdk = typeof import('@sentry/nextjs');

/** Ile zdarzeń trzymamy, zanim SDK się wczyta (żeby bufor nie rósł w nieskończoność). */
const LIMIT_BUFORA = 20;

/**
 * Ile najdłużej czekamy na wolną chwilkę. Tyle samo, ile wynosił poprzedni
 * zapasowy budzik po `DOMContentLoaded`, więc monitoring nie startuje później
 * niż wcześniej — zmienia się tylko moment (bezczynność zamiast `load`).
 */
const LIMIT_OCZEKIWANIA_MS = 3500;

/** `requestIdleCallback` nie ma każde Safari — typujemy go lokalnie. */
type OknoZIdle = Window & {
  requestIdleCallback?: (callback: () => void, opcje?: { timeout: number }) => number;
};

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

/** Zaplanowanie wczytania SDK na pierwszą wolną chwilę (z twardym limitem). */
function wWolnejChwili() {
  const okno = window as OknoZIdle;
  if (typeof okno.requestIdleCallback === 'function') {
    okno.requestIdleCallback(wczytajSdk, { timeout: LIMIT_OCZEKIWANIA_MS });
    return;
  }
  window.setTimeout(wczytajSdk, LIMIT_OCZEKIWANIA_MS);
}

if (DSN) {
  window.addEventListener('error', (event) => zapamietaj(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => zapamietaj(event.reason));

  // Bez czekania na `load`: strona może być kompletna dopiero po kilku
  // sekundach na słabym łączu, a my chcemy oddać wątek natychmiast po
  // hydratacji. Gdy przeglądarka jest zajęta, `timeout` i tak nas wywoła.
  wWolnejChwili();
}

/**
 * Next woła to przy każdym przejściu między trasami (spany nawigacji).
 * Przed wczytaniem SDK nie ma czym ich wysłać, więc są po prostu pomijane —
 * dzięki temu eksport zostaje synchroniczny, a na starcie nie ciągniemy SDK.
 */
export function onRouterTransitionStart(href: string, navigationType: string) {
  sdk?.captureRouterTransitionStart(href, navigationType);
}
