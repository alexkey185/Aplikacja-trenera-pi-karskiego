import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { AppToaster } from '@/components/AppToaster';
import { HorizontalScrollGuard } from '@/components/HorizontalScrollGuard';
import { ThemeProvider } from '@/components/ThemeProvider';
import { WebVitalsReporter } from '@/components/WebVitalsReporter';
import './globals.css';

// `latin-ext` jest konieczny, bo bez niego polskie znaki diakrytyczne
// (ł, ą, ę, ś, ż, ź, ć, ń) lecą z zapasowego kroju systemowego — w tabelach
// i na przyciskach wyglądało to jak inna, cieńsza czcionka.
const inter = Inter({ subsets: ['latin', 'latin-ext'] });

/**
 * Bazowy adres aplikacji. Bez `metadataBase` Next wypisuje przy buildzie
 * „metadataBase property … not set, using http://localhost:3000”, a wszystkie
 * względne adresy w metadanych (OG, canonical) trafiają do podglądu linku jako
 * `http://localhost:3000/...`. Linki do `/demo` i `/zaproszenia/…` idą głównie
 * przez WhatsApp, więc podgląd jest tam realnym kanałem akwizycji.
 * Zmienna jest opcjonalna: produkcja i preview działają bez niej.
 */
const ADRES_SERWISU = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.talentapp.pl';
const TYTUL = 'Talent.';
const OPIS = 'Twoja drużyna, Twoje zasady';

export const metadata: Metadata = {
  metadataBase: new URL(ADRES_SERWISU),
  title: TYTUL,
  description: OPIS,
  // Obraz pochodzi z konwencji plikowej (`app/opengraph-image.png`, 1200×630),
  // generowanej przez `scripts/generate-og-image.mjs`, ale podajemy go też
  // jawnie, żeby miał absolutny adres i `alt` — pliki konwencji nie mają tekstu
  // alternatywnego, a to on czyta się w podglądzie.
  openGraph: {
    type: 'website',
    locale: 'pl_PL',
    siteName: TYTUL,
    // Bez `url`: w layoucie dotyczyłby KAŻDEJ trasy, więc podstrona
    // `/regulamin` ogłaszałaby się jako strona główna. Next nie wyśle wtedy
    // `og:url` wcale — a WhatsApp czy Facebook i tak biorą tytuł, opis i obraz.
    title: TYTUL,
    description: OPIS,
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        alt: 'Talent. — Twoja drużyna, Twoje zasady',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TYTUL,
    description: OPIS,
    images: [
      {
        url: '/twitter-image.png',
        width: 1200,
        height: 630,
        alt: 'Talent. — Twoja drużyna, Twoje zasady',
      },
    ],
  },
  manifest: '/manifest.json',
  // iOS 15/16.0–16.3 nie czyta `display: standalone` z manifestu, więc bez
  // tych metadanych ikona z ekranu głównego otwierała się z paskiem Safari —
  // czyli „nie działa jak aplikacja”. Od iOS 16.4 wystarcza sam manifest,
  // ale te trzy linie nic nie kosztują i zamykają starsze telefony.
  appleWebApp: {
    capable: true,
    title: TYTUL,
    statusBarStyle: 'default',
  },
};

// Pasek adresu/statusu PWA dostaje kolor powierzchni zależny od systemowego
// schematu: jasny `--color-surface-0` z `html.light` (#f1f5f9) to domyślny
// motyw aplikacji, a przy `prefers-color-scheme: dark` ciemny `#020617` —
// wcześniej jeden jasny kolor zostawiał jasny pasek nad ciemną aplikacją.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  // `viewport-fit=cover` jest warunkiem, żeby `env(safe-area-inset-*)`
  // w ogóle zwracało niezerowe wartości w PWA na iPhone'ie. Bez tego
  // dolna nawigacja i karta instalacji stały pod Home Indicatorem.
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f5f9' },
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
  ],
};

// Skrypt anty-FOUC. Musi wykonać się PRZED pierwszym malowaniem treści,
// dlatego stoi jako pierwsze dziecko <body>. Klucz `talent-theme` jest ten
// sam co storageKey w components/ThemeProvider.tsx.
// Domyślnie (brak wpisu lub `light`) ustawia jasny motyw; ciemny wybór
// i tryb systemowy działają bez białego mignięcia.
const SKRYPT_MOTYWU = `(function(){try{var s=localStorage.getItem('talent-theme');var ciemny=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s==='system'&&ciemny);var e=document.documentElement;e.classList.remove('light','dark');e.classList.add(d?'dark':'light');e.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

// Wczesne przechwycenie `beforeinstallprompt`. Chrome na Androidzie potrafi
// wysłać zdarzenie, zanim React skończy hydratację i zamontuje
// `components/PWAInstallPrompt.tsx` / `/instalacja` — zdarzenie jest
// jednorazowe, więc bez tego nasłuchu przycisk „Zainstaluj” nigdy się nie
// pojawiał. Skrypt stoi obok skryptu motywu (pierwsze dzieci <body>), bo
// Next nie pozwala ręcznie dodawać <head> w root layoucie; wykonuje się
// synchronicznie podczas parsowania HTML, czyli przed hydratacją.
// Kontrakt z `lib/install-prompt.ts`: `__deferredInstallPrompt`,
// `talent:install-prompt-ready`, `talent:app-installed`.
const SKRYPT_INSTALACJI = `(function(){window.__deferredInstallPrompt=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__deferredInstallPrompt=e;window.dispatchEvent(new Event('talent:install-prompt-ready'));});window.addEventListener('appinstalled',function(){window.__deferredInstallPrompt=null;window.dispatchEvent(new Event('talent:app-installed'));});})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className="light" suppressHydrationWarning>
      <body className={`${inter.className} bg-surface-0 text-fg antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: SKRYPT_INSTALACJI }} />
        <script dangerouslySetInnerHTML={{ __html: SKRYPT_MOTYWU }} />
        <ThemeProvider>
          {children}
          {/* Zero przesunięcia poziomego — patrz komponent (iOS „pływanie”). */}
          <HorizontalScrollGuard />
          {/* Tylko metryki „poor” trafiają do Sentry — patrz komponent. */}
          <WebVitalsReporter />
          {/* Toaster musi być w root layoucie — toast() wołają też ekrany poza (app),
              np. /auth/login (błędne dane logowania) czy /auth/forgot-password.
              AppToaster sam dobiera jasny/ciemny wariant do motywu. */}
          <AppToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
