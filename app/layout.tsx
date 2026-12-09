import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { AppToaster } from '@/components/AppToaster';
import { ThemeProvider } from '@/components/ThemeProvider';
import { WebVitalsReporter } from '@/components/WebVitalsReporter';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Talent - Aplikacja Trenera',
  description: 'Zarządzaj drużyną i obecnością',
  manifest: '/manifest.json',
  // iOS 15/16.0–16.3 nie czyta `display: standalone` z manifestu, więc bez
  // tych metadanych ikona z ekranu głównego otwierała się z paskiem Safari —
  // czyli „nie działa jak aplikacja”. Od iOS 16.4 wystarcza sam manifest,
  // ale te trzy linie nic nie kosztują i zamykają starsze telefony.
  appleWebApp: {
    capable: true,
    title: 'Talent',
    statusBarStyle: 'default',
  },
};

// Pasek adresu w PWA przeglądarka koloruje na podstawie theme-color,
// więc podajemy osobny odcień dla jasnego i ciemnego motywu systemowego.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f5f9' },
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
  ],
};

// Skrypt anty-FOUC. Musi wykonać się PRZED pierwszym malowaniem treści,
// dlatego stoi jako pierwsze dziecko <body>. Klucz `talent-theme` jest ten
// sam co storageKey w components/ThemeProvider.tsx.
// Bez niego użytkownik ciemnego motywu zobaczyłby biały błysk na starcie.
const SKRYPT_MOTYWU = `(function(){try{var s=localStorage.getItem('talent-theme')||'system';var ciemny=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=s==='dark'||(s==='system'&&ciemny);var e=document.documentElement;e.classList.remove('light','dark');e.classList.add(d?'dark':'light');e.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" suppressHydrationWarning>
      <body className={`${inter.className} bg-surface-0 text-fg antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: SKRYPT_MOTYWU }} />
        <ThemeProvider>
          {children}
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
