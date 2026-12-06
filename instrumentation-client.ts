import * as Sentry from '@sentry/nextjs';

// `instrumentation-client.ts` uruchamia się przed hydratacją, więc łapie też
// błędy, które wydarzą się zanim React przejmie stronę.
// Bez DSN plik jest pusty w praktyce — SDK nie startuje.
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (DSN) {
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
    // Sesje i nagrania sesji są celowo wyłączone: to najbardziej „prywatnościowa”
    // część Sentry, a przy tej skali błędy + transakcje w zupełności wystarczą.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
