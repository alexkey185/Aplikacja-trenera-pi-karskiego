import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppBackground } from '@/components/AppBackground';
import { PanelTreneraLink } from '@/components/PanelTreneraLink';
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt';
import { RodzicBottomNav } from '@/components/RodzicBottomNav';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ToastListener } from '@/components/ToastListener';
import { ZapiszOstatniPanel } from '@/components/ZapiszOstatniPanel';
import { getAuthUserId } from '@/lib/auth';
import { getDzieciRodzica } from '@/lib/rodzic';
import { NAGLOWEK_WARMUP_WEWNETRZNY, czyWartoscWarmup } from '@/lib/warmup';

const LINKI_NAWIGACJI = [
  { href: '/rodzic', label: 'Panel' },
  { href: '/rodzic/kalendarz', label: 'Kalendarz' },
  { href: '/rodzic/ustawienia', label: 'Ustawienia' },
] as const;

/**
 * Wydzielona grupa tras dla opiekunów (/rodzic/*).
 *
 * Rodzic nie widzi nawigacji trenera (pulpit, kadra, statystyki), bo RLS nie
 * daje mu dostępu do danych drużyny. Trener, który jest też rodzicem, dostaje
 * dodatkowy link powrotny do panelu trenera — oba obszary współistnieją.
 */
export default async function RodzicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Warmup z crona: nagłówek ustawia wyłącznie `lib/supabase/proxy.ts` po
  // weryfikacji `x-warmup-key`. Layout nie woła wtedy `getAuthUserId()` ani
  // `getDzieciRodzica()` — przepuszcza lekką treść strony, żeby funkcja i baza
  // zdążyły się rozgrzać bez `307` na logowanie.
  if (czyWartoscWarmup((await headers()).get(NAGLOWEK_WARMUP_WEWNETRZNY))) {
    return <div className="min-h-dvh w-full bg-surface-0">{children}</div>;
  }

  const userId = await getAuthUserId();
  if (!userId) redirect('/auth/login');

  // Herb klubu w górnym wierszu obok wordmarka `talent.`: pierwszy niepusty
  // `logo_url` drużyn dzieci (rodzeństwo w jednym klubie dzieli jeden plik).
  // `getDzieciRodzica` jest cache'owany per żądanie, więc layout i strona
  // (panel albo kalendarz) czytają `zawodnik_opiekunowie`/`druzyny` tylko raz.
  // Gdy klub nie ma herbu, kafelek pokazuje tarczę `T.` marki.
  const dzieci = await getDzieciRodzica();
  const herbKlubu = dzieci.find((dziecko) => dziecko.druzynaLogoUrl) ?? null;

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-clip bg-surface-0">
      <AppBackground />

      {/*
        Wordmark | nawigacja rodzica (od `md`) | skrót do panelu trenera | herb.

        Na telefonie pigułki nawigacji znikają, bo ich miejsce zajmuje
        `RodzicBottomNav` — trzy pozycje z celem dotyku 48 px zamiast linków
        wielkości 28 px wpakowanych w nagłówek. W nagłówku zostaje wordmark
        i prawa grupa: opcjonalny skrót do panelu trenera (sama ikona, nazwę
        trzyma `aria-label`) oraz kafelek herbu 60×60. Wylogowanie mieszka
        w `/rodzic/ustawienia` — ikona w prawym górnym rogu stała obok logo na
        wyciągnięcie palca i kończyła sesję przy przypadkowym dotknięciu.
      */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[calc(1.25rem_+_var(--safe-top))] md:px-6">
        <Link
          href="/rodzic"
          className="shrink-0 whitespace-nowrap text-3xl font-black tracking-tighter text-fg"
        >
          talent<span className="text-ok">.</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <nav
            aria-label="Nawigacja rodzica"
            className="hidden items-center gap-1 rounded-xl border border-line bg-surface-1/70 p-1 md:flex"
          >
            {LINKI_NAWIGACJI.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          {/*
            Skrót do panelu trenera dogrywa się po nagłówku: `getDruzyny()`
            potrzebuje rundy do bazy, a nagłówek i treść panelu nie muszą na
            nią czekać (szczegóły w `PanelTreneraLink`).
          */}
          <Suspense fallback={null}>
            <PanelTreneraLink />
          </Suspense>
          {/* Herb wypełnia cały kafelek od krawędzi do krawędzi — bez ramki,
              tła i paddingu. Brak wgranego logo to sygnet `t.` marki Talent. */}
          <div className="h-[60px] w-[60px] shrink-0 overflow-hidden rounded-2xl">
            {herbKlubu?.druzynaLogoUrl ? (
              <Image
                src={herbKlubu.druzynaLogoUrl}
                alt={`Herb klubu ${herbKlubu.druzynaNazwa}`}
                width={60}
                height={60}
                className="block h-full w-full object-cover"
              />
            ) : (
              // Ikona PWA (sygnet `t.` marki Talent) to pełny ciemny kafel marki
              // od krawędzi do krawędzi — jako zwykły <img> nie przechodzi przez
              // optymalizator SVG Nexta i nie wymaga `dangerouslyAllowSVG`.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/icons/icon.svg"
                alt=""
                width={60}
                height={60}
                className="block h-full w-full object-cover"
              />
            )}
          </div>
        </div>
      </header>

      {/* Szklana kapsuła nawigacji ma 62 px wysokości i stoi na
          `--nav-bottom` (`max(0px, var(--safe-bottom) - 12 px)`: Android z
          przyciskami systemowymi 0 px, iPhone 22 px nad krawędzią). Padding `<main>`
          5rem (80 px) + `p-4` (16 px) na wewnętrznym kontenerze zostawia
          34 px prześwitu nad jej górną krawędzią, a `var(--safe-bottom)`
          podnosi go razem z paskiem. `overflow-x-clip` na wrapperze wyżej
          blokuje poziome „pływanie” strony. */}
      <main className="relative z-10 w-full flex-1 pb-[calc(5rem_+_var(--safe-bottom))] md:pb-10">
        <div className="mx-auto w-full max-w-4xl p-4 md:p-6">{children}</div>
      </main>

      <RodzicBottomNav />
      <ZapiszOstatniPanel />

      <Suspense fallback={null}>
        <ToastListener />
      </Suspense>
      <ServiceWorkerRegister />
      {/* Zachęta do instalacji PWA — na iPhone bez instalacji push w ogóle nie działa. */}
      <PWAInstallPrompt wariant="rodzic" />
    </div>
  );
}
