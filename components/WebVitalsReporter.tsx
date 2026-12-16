'use client';

import { useReportWebVitals } from 'next/web-vitals';

import { wyslijWiadomoscDoSentry } from '@/lib/sentry-mostek';

/**
 * Core Web Vitals → Sentry.
 *
 * @sentry/nextjs sam mierzy witalności jako span transakcji, ale przy
 * `tracesSampleRate = 0.05` (patrz instrumentation-client.ts) 95% pomiarów
 * nigdy nie opuszcza przeglądarki. Dlatego wysyłamy osobne zdarzenie tylko
 * dla metryk ocenionych jako „poor” — czyli tam, gdzie naprawdę trzeba
 * coś poprawić. Ruch to kilka zdarzeń w miesiącu, a nie strumień.
 *
 * SDK wczytuje leniwie `instrumentation-client.ts` (jedyne miejsce z importem
 * `@sentry/nextjs` w przeglądarce). Tutaj wysyłamy przez mostek — dzięki temu
 * raport nie otwiera własnego punktu dynamicznego importu SDK.
 *
 * Świadomie NIE wysyłamy `metric.id` ani żadnych danych użytkownika —
 * tylko nazwę metryki, wartość i ocenę.
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    // Wartości w ms (LCP, FCP, INP, TTFB) i bezjednostkowe (CLS).
    if (metric.rating !== 'poor') return;
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;

    wyslijWiadomoscDoSentry(`Słabe web-vitals: ${metric.name}`, {
      level: 'warning',
      tags: {
        metryka: metric.name,
        ocena: metric.rating,
      },
      extra: {
        wartosc: Math.round(metric.value * 1000) / 1000,
        // navigationType: 'navigate' | 'reload' | 'back-forward' | ...
        typNawigacji: metric.navigationType,
      },
      fingerprint: ['web-vitals', metric.name],
    });
  });

  return null;
}
