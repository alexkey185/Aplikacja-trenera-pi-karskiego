'use client';

import { useReportWebVitals } from 'next/web-vitals';

/**
 * Core Web Vitals → Sentry.
 *
 * @sentry/nextjs sam mierzy witalności jako span transakcji, ale przy
 * `tracesSampleRate = 0.05` (patrz instrumentation-client.ts) 95% pomiarów
 * nigdy nie opuszcza przeglądarki. Dlatego wysyłamy osobne zdarzenie tylko
 * dla metryk ocenionych jako „poor” — czyli tam, gdzie naprawdę trzeba
 * coś poprawić. Ruch to kilka zdarzeń w miesiącu, a nie strumień.
 *
 * SDK wczytujemy dynamicznie: to ~133 kB po gzipie, którego nie ma sensu
 * ciągnąć przy każdym starcie tylko po to, żeby większość użytkowników
 * nigdy nic nie wysłała (a na LTE waży to więcej niż cały ekran startowy).
 *
 * Świadomie NIE wysyłamy `metric.id` ani żadnych danych użytkownika —
 * tylko nazwę metryki, wartość i ocenę.
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    // Wartości w ms (LCP, FCP, INP, TTFB) i bezjednostkowe (CLS).
    if (metric.rating !== 'poor') return;
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;

    void import('@sentry/nextjs')
      .then((Sentry) =>
        Sentry.captureMessage(`Słabe web-vitals: ${metric.name}`, {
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
        }),
      )
      .catch(() => {
        // Brak chunka z SDK nie może wywracać strony — metryka po prostu ginie.
      });
  });

  return null;
}
