'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Download, MoreVertical, Plus, Share } from 'lucide-react';

import { useMounted } from '@/lib/use-mounted';
import {
  adresInstalacji,
  czyZainstalowana,
  krokiInstalacji,
  przegladarkaWbudowana,
  tytulInstalacji,
  wykryjPlatforme,
  type IkonaKroku,
} from '@/lib/instalacja';

/**
 * Instrukcja instalacji dopasowana do urządzenia.
 *
 * Czego tu celowo nie ma: własnego przycisku „Zainstaluj” na iPhone — iOS nie
 * udostępnia żadnego API instalacji, więc jedyne, co można zrobić, to pokazać,
 * gdzie kliknąć. Na Androidzie i desktopie Chrome wystawia `beforeinstallprompt`
 * i wtedy przycisk uruchamia prawdziwe okienko systemowe.
 *
 * Detekcję platformy czytamy w trakcie renderu (nie w efekcie), bo to zwykły
 * odczyt `navigator`/`matchMedia` — ten sam wzorzec co w `PWAInstallPrompt`.
 * Efekt służy tylko do podpięcia listenerów.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const IKONY_KROKOW: Record<IkonaKroku, typeof Share> = {
  udostepnij: Share,
  menu: MoreVertical,
  dodaj: Plus,
  gotowe: Check,
};

export function InstalacjaAplikacji() {
  const mounted = useMounted();
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [poInstalacji, setPoInstalacji] = useState(false);
  const [anulowano, setAnulowano] = useState(false);
  const [skopiowano, setSkopiowano] = useState(false);

  useEffect(() => {
    const przechwyc = (event: Event) => {
      // Bez `preventDefault` Chrome pokazałby własne okienko w losowym
      // momencie; chcemy je tylko po kliknięciu w nasz przycisk.
      event.preventDefault();
      setPrompt(event as BeforeInstallPromptEvent);
    };
    const zainstalowano = () => {
      setPrompt(null);
      setPoInstalacji(true);
    };

    window.addEventListener('beforeinstallprompt', przechwyc);
    window.addEventListener('appinstalled', zainstalowano);
    return () => {
      window.removeEventListener('beforeinstallprompt', przechwyc);
      window.removeEventListener('appinstalled', zainstalowano);
    };
  }, []);

  // Wartość przed hydratacją nie ma znaczenia: pierwszy render to szkielet,
  // ale typ musi być konkretny, żeby dalej nie ciągnąć `null` przez cały JSX.
  const platforma = mounted
    ? wykryjPlatforme(navigator.userAgent, navigator.maxTouchPoints)
    : 'desktop';
  const wbudowana = mounted ? przegladarkaWbudowana(navigator.userAgent) : null;
  const zainstalowana =
    mounted &&
    czyZainstalowana(
      window.matchMedia('(display-mode: standalone)').matches,
      (navigator as unknown as { standalone?: boolean }).standalone === true,
    );

  const zainstaluj = useCallback(async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') {
      setPrompt(null);
      setPoInstalacji(true);
    } else {
      setAnulowano(true);
    }
  }, [prompt]);

  const kopiujLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(adresInstalacji(window.location.origin));
      setSkopiowano(true);
    } catch {
      // Starsze przeglądarki bez Clipboard API — link i tak widać w pasku adresu.
      setSkopiowano(false);
    }
  }, []);

  if (!mounted) {
    return <div className="h-64 animate-pulse rounded-3xl border border-line bg-surface-1/60" />;
  }

  if (zainstalowana || poInstalacji) {
    return (
      <section className="rounded-3xl border border-green-400/30 bg-green-500/10 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-green-400/30 bg-green-500/15">
            <Check className="h-5 w-5 text-ok" strokeWidth={2.5} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-fg">Talent jest już na ekranie głównym</h2>
            <p className="mt-0.5 text-xs text-fg-muted">
              Ikona otwiera Talent jednym kliknięciem, bez paska adresu.
            </p>
          </div>
        </div>
        <Link
          href="/start"
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-fg transition-colors hover:bg-green-400"
        >
          Otwórz aplikację
        </Link>
      </section>
    );
  }

  const kroki = krokiInstalacji(platforma);

  return (
    <div className="space-y-4">
      {wbudowana && (
        <section
          role="alert"
          className="rounded-2xl border border-yellow-400/40 bg-yellow-500/10 p-4"
        >
          <h2 className="text-sm font-bold text-warn">Najpierw otwórz w Safari albo Chrome</h2>
          <p className="mt-1 text-xs leading-relaxed text-warn-soft">
            Ta strona działa w przeglądarce aplikacji {wbudowana} i tam nie da się dodać ikony.
            Kliknij ⋯ w prawym górnym rogu i wybierz{' '}
            <strong className="text-warn">„Otwórz w przeglądarce”</strong>.
          </p>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-surface-1/80 p-5 shadow-lg shadow-black/30">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-green-400/20 bg-green-500/10">
            <Download className="h-5 w-5 text-ok" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-fg">{tytulInstalacji(platforma)}</h2>
            <p className="mt-0.5 text-xs text-fg-muted">Zajmie pół minuty.</p>
          </div>
        </div>

        {platforma === 'android' && prompt && (
          <button
            type="button"
            onClick={zainstaluj}
            className="mb-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-green-500 to-green-600 px-4 py-3 text-sm font-bold text-fg transition-all hover:from-green-400 hover:to-green-500 hover:shadow-lg hover:shadow-green-500/40"
          >
            <Download className="h-4 w-4" />
            Zainstaluj teraz
          </button>
        )}

        <ol className="space-y-3">
          {kroki.map((krok, indeks) => {
            const Ikona = IKONY_KROKOW[krok.ikona];
            return (
              <li key={krok.tytul} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-overlay-2 text-[11px] font-bold text-fg">
                  {indeks + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                    {krok.tytul}
                    <Ikona className="h-3.5 w-3.5 shrink-0 text-ok" />
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">{krok.opis}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {platforma === 'ios' && (
          <p className="mt-4 rounded-xl bg-overlay-1 px-3 py-2.5 text-[11px] leading-relaxed text-fg-muted">
            Musisz mieć Safari — Chrome i inne przeglądarki na iPhone nie mają opcji „Dodaj do
            ekranu początkowego”.
          </p>
        )}

        {anulowano && (
          <p role="status" className="mt-4 text-xs text-warn-soft">
            Instalację anulowano — możesz spróbować ponownie krokami powyżej.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface-1/60 p-4">
        <p className="text-xs leading-relaxed text-fg-muted">
          Po instalacji ikona otwiera panel jednym kliknięciem, bez paska adresu. Powiadomienia
          o zgłoszeniach obecności dostaje <strong className="text-fg-soft">kadra drużyny</strong> —
          trener włącza je u siebie w Ustawieniach → Powiadomienia.
        </p>
        <button
          type="button"
          onClick={kopiujLink}
          className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            skopiowano
              ? 'border-green-400/50 bg-green-500/15 text-ok-soft'
              : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
          }`}
        >
          {skopiowano ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {skopiowano ? 'Skopiowano link' : 'Skopiuj link do tej strony'}
        </button>
      </section>
    </div>
  );
}
  