'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, BellOff, ChevronRight, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import {
  usunSubskrypcje,
  wyslijPowiadomienieTestowe,
  zapiszSubskrypcje,
} from '@/lib/powiadomienia-akcje';

/**
 * Status i przełącznik web push dla bieżącego urządzenia.
 *
 * Komponent wstawiamy do WNĘTRZA karty „Powiadomienia” w ustawieniach
 * (`/ustawienia`, `/rodzic/ustawienia`). Nie ma własnej ramki, ikony ani
 * nagłówka — te ma już karta. Wcześniej renderował drugą kartę z drugim
 * tytułem „Powiadomienia” i niemal tym samym zdaniem, co na telefonie
 * wyglądało jak karta w karcie i dublowało opis.
 *
 * Stan trzymamy lokalnie, bo subskrypcja jest właściwością urządzenia,
 * nie konta: telefon może mieć push włączony, a laptop nie.
 */

type Stan =
  | 'ladowanie'
  | 'niedostepne'
  | 'niewspierane'
  | 'wymaga-instalacji'
  | 'brak-kluczy'
  | 'zablokowane'
  | 'wylaczone'
  | 'wlaczone';

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function rejestracjaServiceWorkera(): Promise<ServiceWorkerRegistration> {
  const istniejaca = await navigator.serviceWorker.getRegistration('/');
  if (istniejaca) return istniejaca;
  return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
}

export function PushToggle({
  className = '',
  blokada,
}: {
  /** Dodatkowe klasy (np. odstęp) — komponent nie ma własnej ramki. */
  className?: string;
  /**
   * Gdy jest ustawiona, komponent nie proponuje włączenia pusha — tylko tłumaczy,
   * dlaczego powiadomienia są niedostępne (dziś: wspólne konto demo; rodzic
   * ma push odblokowany od 2026-12-25). Sprawdzanie możliwości przeglądarki
   * jest wtedy pomijane, żeby komunikat był jednoznaczny i nie kończył się
   * martwym przyciskiem.
   */
  blokada?: string;
}) {
  const [stan, setStan] = useState<Stan>(blokada ? 'niedostepne' : 'ladowanie');
  const [zajete, setZajete] = useState(false);
  const [testWyslany, setTestWyslany] = useState(false);

  useEffect(() => {
    let anulowane = false;

    const sprawdz = async () => {
      if (blokada) {
        if (!anulowane) setStan('niedostepne');
        return;
      }
      if (!VAPID_PUBLIC_KEY) {
        if (!anulowane) setStan('brak-kluczy');
        return;
      }
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        const iOS =
          /iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const standalone = window.matchMedia('(display-mode: standalone)').matches;
        if (!anulowane) setStan(iOS && !standalone ? 'wymaga-instalacji' : 'niewspierane');
        return;
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
        if (!anulowane) setStan('zablokowane');
        return;
      }

      try {
        const rejestracja = await rejestracjaServiceWorkera();
        const subskrypcja = await rejestracja.pushManager.getSubscription();
        if (!anulowane) setStan(subskrypcja ? 'wlaczone' : 'wylaczone');
      } catch (err) {
        console.warn('Push: nie udało się sprawdzić subskrypcji', err);
        if (!anulowane) setStan('niewspierane');
      }
    };

    void sprawdz();
    return () => {
      anulowane = true;
    };
  }, [blokada]);

  const wlacz = useCallback(async () => {
    if (!VAPID_PUBLIC_KEY) return;
    setZajete(true);
    try {
      const zgoda = await Notification.requestPermission();
      if (zgoda !== 'granted') {
        setStan('zablokowane');
        toast.error('Przeglądarka nie zgodziła się na powiadomienia.');
        return;
      }

      const rejestracja = await rejestracjaServiceWorkera();
      const subskrypcja = await rejestracja.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });

      const wynik = await zapiszSubskrypcje(subskrypcja.toJSON(), navigator.userAgent);
      if (!wynik.ok) {
        await subskrypcja.unsubscribe().catch(() => {});
        toast.error(wynik.message);
        return;
      }

      setStan('wlaczone');
      toast.success(wynik.message);
    } catch (err) {
      console.error('Push: subskrypcja', err);
      toast.error('Nie udało się włączyć powiadomień na tym urządzeniu.');
    } finally {
      setZajete(false);
    }
  }, []);

  const wylacz = useCallback(async () => {
    setZajete(true);
    try {
      const rejestracja = await navigator.serviceWorker.getRegistration('/');
      const subskrypcja = await rejestracja?.pushManager.getSubscription();
      if (subskrypcja) {
        await usunSubskrypcje(subskrypcja.endpoint);
        await subskrypcja.unsubscribe();
      }
      setStan('wylaczone');
      setTestWyslany(false);
      toast.success('Powiadomienia wyłączone na tym urządzeniu.');
    } catch (err) {
      console.error('Push: unsubscribe', err);
      toast.error('Nie udało się wyłączyć powiadomień.');
    } finally {
      setZajete(false);
    }
  }, []);

  const wyslijTest = useCallback(async () => {
    setZajete(true);
    try {
      const wynik = await wyslijPowiadomienieTestowe();
      if (wynik.ok) {
        setTestWyslany(true);
        toast.success(wynik.message);
      } else {
        toast.error(wynik.message);
      }
    } finally {
      setZajete(false);
    }
  }, []);

  // Opis mówi WYŁĄCZNIE o stanie urządzenia — tło („co daje push”) jest
  // w nagłówku karty, żeby to samo zdanie nie pojawiało się dwa razy.
  const opis: Record<Stan, string> = {
    ladowanie: 'Sprawdzam możliwości tego urządzenia…',
    niedostepne: blokada ?? '',
    niewspierane: 'Ta przeglądarka nie obsługuje powiadomień push.',
    'wymaga-instalacji':
      'Na iPhone powiadomienia push działają tylko z ikony na ekranie głównym. Dodaj aplikację do ekranu początkowego (Udostępnij → Dodaj do ekranu początkowego) i wróć tutaj.',
    'brak-kluczy':
      'Powiadomienia push nie są jeszcze skonfigurowane — treść powiadomień i tak znajdziesz w aplikacji.',
    zablokowane:
      'Powiadomienia są zablokowane w ustawieniach przeglądarki. Odblokuj je dla tej strony, żeby włączyć push.',
    wylaczone: 'Wyłączone na tym urządzeniu.',
    wlaczone: 'Włączone na tym urządzeniu. Możesz wysłać test.',
  };

  const pokazPrzyciski = stan === 'wylaczone' || stan === 'wlaczone';

  return (
    <div className={className}>
      <p
        className={`text-xs leading-relaxed ${
          stan === 'wlaczone' ? 'text-ok' : 'text-fg-muted'
        }`}
      >
        {opis[stan]}
      </p>

      {/* iOS w Safari (bez ikony na ekranie głównym) nie ma `PushManager` —
          zamiast martwego przycisku pokazujemy drogę do instrukcji instalacji
          (`/instalacja`, publiczna, bez logowania). Ten sam adres jest
          w wiadomości dla rodzica (`lib/instalacja.ts`). */}
      {stan === 'wymaga-instalacji' ? (
        <Link
          href="/instalacja"
          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-ok-strong hover:underline"
        >
          Jak dodać ikonę na ekran główny
          <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        </Link>
      ) : null}

      {pokazPrzyciski ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {stan === 'wylaczone' ? (
            <button
              type="button"
              onClick={wlacz}
              disabled={zajete}
              className="inline-flex items-center gap-2 rounded-xl border border-green-400/40 bg-green-500/20 px-3 py-2 text-xs font-semibold text-ok-soft transition-colors hover:bg-green-500/30 disabled:opacity-60"
            >
              {zajete ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              Włącz powiadomienia
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={wyslijTest}
                disabled={zajete || testWyslany}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {testWyslany ? 'Wysłano test' : 'Wyślij test'}
              </button>
              <button
                type="button"
                onClick={wylacz}
                disabled={zajete}
                className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-fg-muted transition-colors hover:text-fg disabled:opacity-60"
              >
                <BellOff className="h-3.5 w-3.5" /> Wyłącz
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

