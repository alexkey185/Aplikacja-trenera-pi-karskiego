import * as Sentry from '@sentry/nextjs';

// Konwencja Next.js: `register()` odpala się raz, przy starcie instancji serwera
// (runtime nodejs i edge), a `onRequestError` przy każdym błędzie serwerowym.
//
// Sentry jest opcjonalne: bez NEXT_PUBLIC_SENTRY_DSN nie inicjalizujemy SDK,
// więc dev, build i testy działają identycznie jak wcześniej — zero narzutu,
// zero requestów w tle.
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function register() {
  if (!DSN) return;

  Sentry.init({
    dsn: DSN,
    environment:
      process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    // 10% transakcji wystarczy, żeby zauważyć regresję (np. wolne zapytanie
    // do Supabase) i nie wyczerpać darmowego limitu.
    tracesSampleRate: 0.1,
    // Aplikacja trzyma dane dzieci (imiona, nazwiska, kontakt do rodzica) —
    // nie wysyłamy do zewnętrznego serwisu nagłówków, ciasteczek, parametrów
    // zapytania, ciał żądań ani identyfikacji użytkownika (w tym IP).
    // `dataCollection` to następca `sendDefaultPii` w SDK v11.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      urlQueryParams: false,
      httpBodies: [],
    },
  });
}

export const onRequestError = Sentry.captureRequestError;
