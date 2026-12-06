import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Talent - Aplikacja Trenera',
  description: 'Zarządzaj drużyną i obecnością',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl">
      <body className={`${inter.className} bg-[#020617] text-white antialiased`}>
        {children}
        {/* Toaster musi być w root layoucie — toast() wołają też ekrany poza (app),
            np. /auth/login (błędne dane logowania) czy /auth/forgot-password. */}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}