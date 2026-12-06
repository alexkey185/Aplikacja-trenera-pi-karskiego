'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';

export function ServiceWorkerRegister() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  // Ustawiane, gdy użytkownik sam kliknie „Odśwież" — wtedy wolno przeładować
  // stronę, nawet jeśli w tej sesji nie było jeszcze aktywnego workera.
  const updateRequestedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      return;
    }

    let cancelled = false;
    let intervalId: NodeJS.Timeout;

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
        if (cancelled) return;

        if (reg.waiting) setWaitingWorker(reg.waiting);

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
            }
          });
        });

        intervalId = setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      } catch (err) {
        console.warn('SW błąd:', err);
      }
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register);

    // Przy PIERWSZEJ instalacji `clients.claim()` przejmuje kontrolę nad stroną.
    // Przeładowanie w tym momencie oznaczałoby podwójne ładowanie aplikacji
    // (a na mobile to realne opóźnienie), więc reagujemy tylko na aktualizacje.
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (!hadController && !updateRequestedRef.current) return;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  useEffect(() => {
    if (!waitingWorker) return;
    const toastId = toast.info('Dostępna nowa wersja', {
      description: 'Odśwież, żeby zobaczyć najnowsze zmiany.',
      duration: Infinity,
      action: {
        label: 'Odśwież',
        onClick: () => {
          updateRequestedRef.current = true;
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          toast.dismiss(toastId);
        },
      },
      icon: <RefreshCw className="w-4 h-4" />,
    });
    
    // POPRAWKA: Dodane nawiasy klamrowe, aby funkcja nie zwracała string/number
    return () => { 
      toast.dismiss(toastId); 
    };
  }, [waitingWorker]);

  return null;
}