import type { NextConfig } from 'next';
import bundleAnalyzer from '@next/bundle-analyzer';
import { withSentryConfig } from '@sentry/nextjs/config';

import { budujCsp } from './lib/csp';

// Automatycznie wyciągamy adres Supabase ze zmiennych środowiskowych
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

if (!supabaseUrl) {
  throw new Error(
    'NEXT_PUBLIC_SUPABASE_URL is not set. Add it to .env.local.'
  );
}

const supabaseHostname = new URL(supabaseUrl).hostname;

const nextConfig: NextConfig = {
  cacheComponents: false,
  images: {
    qualities: [75, 100],
    // Dodajemy Supabase do białej listy dozwolonych serwerów dla <Image>
    remotePatterns: [
      {
        protocol: 'https',
        hostname: supabaseHostname,
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  experimental: {
    serverActions: {
      // Logo drużyny ma limit 2 MB (`app/(app)/profil/logo-actions.ts`), ale
      // przez Server Action leci w FormData razem z resztą pól, a przeglądarka
      // dokłada granice części i nagłówki. 3 MB daje zapas na ten narzut, a
      // nadal ucina żądania, których i tak nie chcielibyśmy przyjmować.
      bodySizeLimit: '3mb',
    },
    optimizePackageImports: ['lucide-react'],
    // Cache routera po stronie przeglądarki (pamięć, nie dysk).
    //
    // Domyślnie `dynamic` = 0, czyli KAŻDE kliknięcie w zakładkę to nowe
    // żądanie do serwera — na LTE oznacza to round-trip + render strony
    // (kilkaset ms, przy słabym zasięgu ponad sekundę). Trener przełącza się
    // między Pulpitem a Kadrą kilkanaście razy pod rząd, więc 30 s „pamięci”
    // daje powtórne przejścia natychmiast — bez sieci.
    //
    // Bezpieczeństwo świeżości: trasy i tak są `force-dynamic`, a Server
    // Actions (zapis obecności, dodanie wydarzenia) unieważniają segment
    // w cache routera, więc po zapisie użytkownik widzi nowe dane od razu.
    // Ryzyko ogranicza się do danych, które zmieniłby ktoś INNY w ciągu
    // 30 sekund — przy tej skali (jeden trener, jedna drużyna) nieistotne.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  // Kanoniczny host: `talentapp.pl` → `www.talentapp.pl` (308, ścieżka i query
  // zostają). OAuth (Google → Supabase → `/auth/callback`) zapisuje ciasteczko
  // PKCE (`code_verifier`) dla hosta, na którym zaczął się login; gdyby login
  // startował na gołym `talentapp.pl`, a callback wrócił na `www` (albo
  // odwrotnie), przeglądarka nie wysłałaby ciasteczka i Supabase odpowiadał
  // `flow_state_not_found`. Jeden host = jedno miejsce na ciasteczka sesji.
  // `has: host` nie łapie preview Vercela ani localhosta.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'talentapp.pl' }],
        destination: 'https://www.talentapp.pl/:path*',
        permanent: true,
      },
    ];
  },
  // Landing pod "/" bez iframe: dokument HTML z public/ jest serwowany
  // bezpośrednio (jedno żądanie zamiast dwóch, własne meta i og:image).
  // beforeFiles wygrywa zarówno z plikami z public, jak i z trasami stron,
  // więc app/page.tsx nie jest już potrzebny.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/',
          destination: '/talent-landing-v10-intro.html',
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      // Landing (rewrite z "/") to statyczny plik z public/ — domyślnie Next
      // serwuje go z "max-age=0", czyli każda wizyta to dodatkowa rewalidacja.
      // Pozwalamy przeglądarce użyć kopii przez 5 minut, a CDN trzymać ją godzinę.
      {
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      // Pliki fontów landingu — niezmienne. Nazwy mają sufiks wersji (`-v1`),
      // bo i tak trafiają do cache na rok (przeglądarka) i do cache-first
      // w service workerze; podmiana bez zmiany nazwy byłaby dla użytkownika
      // niewidoczna. Zmieniasz font? Podbij sufiks w HTML-u i CACHE_NAME w sw.js.
      {
        source: '/fonts/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // Service worker — bez cache, scope na całą appkę
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      // Wszystkie inne ścieżki — nagłówki bezpieczeństwa
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          // CSP startuje jako **raportujący**: przeglądarka niczego nie blokuje,
          // tylko zgłasza naruszenia (konsola + Sentry). Bez tego kroku nie da
          // się bezpiecznie włączyć egzekwowania — landing to statyczny HTML
          // z inline skryptami, któremu nonce nie da się wstrzyknąć.
          // Naruszenia z produkcji wyłapią brakujące źródła; dopiero potem
          // nagłówek zmienia się na egzekwujący (patrz komentarz w lib/csp.ts).
          {
            key: 'Content-Security-Policy-Report-Only',
            value: budujCsp({
              supabaseUrl,
              sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
              isDev: process.env.NODE_ENV === 'development',
            }),
          },
          // Odcina `window.opener` od obcych okien (clickjacking/„tabnabbing”).
          // Logowanie Google idzie przekierowaniem, nie popupem, więc nic tu
          // nie przestaje działać — sprawdzone w app/auth/login/page.tsx:58.
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

// Sentry: plugin dokłada wyłącznie instrumentation (błędy serwerowe/klienckie)
// i upload source map. Bez SENTRY_AUTH_TOKEN nic nie wysyła na zewnątrz,
// więc build lokalny i na Vercelu bez Sentry zachowuje się jak dotąd.
//
// Bundle analyzer włącza się tylko przy `npm run analyze` (ANALYZE=true) —
// `@next/bundle-analyzer` był w devDependencies, ale nigdzie niepodłączony,
// więc nie dało się zobaczyć, co siedzi w 424 KB największego chunka.
const withAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === 'true' });

export default withSentryConfig(withAnalyzer(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: false,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  // SDK jest ładowany leniwie, ale i tak siedzi w chunkach — usuwamy z niego
  // martwy kod. Replays są wyłączone w `instrumentation-client.ts`
  // (`replaysSessionSampleRate: 0`, `replaysOnErrorSampleRate: 0`), więc
  // nagrywanie iframe'ów, shadow DOM i worker kompresji są zbędne.
  // `excludeTracing` celowo zostaje wyłączone: transakcje i spany nawigacji
  // (tracesSampleRate 0.05) są częścią monitoringu.
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
  },
});