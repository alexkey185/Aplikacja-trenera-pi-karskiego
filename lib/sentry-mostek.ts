/**
 * Kontrakt między kodem aplikacji a Sentry wczytanym leniwie w
 * `instrumentation-client.ts`.
 *
 * `instrumentation-client.ts` jest JEDYNYM miejscem w przeglądarce, które
 * importuje `@sentry/nextjs`. Dzięki temu jest jeden punkt ładowania SDK
 * i jedna kolejka zdarzeń. Komponenty klienckie (np. raport web-vitals)
 * wołają ten mostek zamiast otwierać własny dynamiczny import.
 *
 * Mostek powstaje tylko przy ustawionym `NEXT_PUBLIC_SENTRY_DSN`; bez DSN
 * wywołania są bezpiecznym no-opem.
 */
export type PoziomWiadomosciSentry = 'fatal' | 'error' | 'warning' | 'log' | 'info' | 'debug';

export type OpcjeWiadomosciSentry = {
  level?: PoziomWiadomosciSentry;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  fingerprint?: string[];
};

export type MostekSentry = {
  captureMessage(wiadomosc: string, opcje?: OpcjeWiadomosciSentry): void;
};

declare global {
  interface Window {
    __talentSentry?: MostekSentry;
  }
}

/** Wysyła wiadomość przez mostek (albo nic nie robi, gdy Sentry jest wyłączone). */
export function wyslijWiadomoscDoSentry(
  wiadomosc: string,
  opcje?: OpcjeWiadomosciSentry,
): void {
  if (typeof window === 'undefined') return;
  window.__talentSentry?.captureMessage(wiadomosc, opcje);
}
