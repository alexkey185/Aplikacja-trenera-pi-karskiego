import { CalendarCheck } from 'lucide-react';
import {
  POWOD_LABEL,
  STATUS_DEKLARACJI_KLASA,
  STATUS_DEKLARACJI_LABEL,
  podsumujDeklaracje,
  type DeklaracjaNaTreningu,
} from '@/lib/deklaracje';

/**
 * Deklaracje rodziców na liście obecności (`/kalendarz/[id]/obecnosc`).
 *
 * Zastąpiły sekcję „Zgłoszenia nieobecności” z przyciskami Akceptuj/Odrzuć:
 * trener nie rozpatruje już zgłoszeń, tylko widzi, kto zadeklarował obecność,
 * a kto nieobecność (z powodem) — i na tej podstawie odhacza listę.
 */
export function DeklaracjeObecnosci({ deklaracje }: { deklaracje: DeklaracjaNaTreningu[] }) {
  if (deklaracje.length === 0) return null;

  const { obecni, nieobecni } = podsumujDeklaracje(deklaracje.map((wpis) => wpis.status));

  return (
    <section
      aria-label="Deklaracje obecności rodziców"
      className="mb-5 animate-fadeIn rounded-2xl border border-line bg-surface-1/80 p-4 shadow-xl shadow-black/40 backdrop-blur-md"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CalendarCheck className="h-4 w-4 flex-shrink-0 text-ok" />
        <h2 className="text-sm font-bold text-fg">Deklaracje rodziców</h2>
        <span className="text-[11px] text-fg-muted">
          {obecni} obecnych · {nieobecni} nieobecnych
        </span>
      </div>

      <ul className="space-y-2">
        {deklaracje.map((deklaracja) => (
          <li
            key={deklaracja.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-overlay-1 px-3 py-2"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-fg">{deklaracja.zawodnik}</div>
              {deklaracja.status === 'nieobecny' && (
                <div className="text-[11px] text-fg-muted">
                  {POWOD_LABEL[deklaracja.powod ?? 'inne'] ?? 'Inne'}
                </div>
              )}
            </div>
            <span
              className={`flex-shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_DEKLARACJI_KLASA[deklaracja.status]}`}
            >
              {STATUS_DEKLARACJI_LABEL[deklaracja.status]}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[11px] text-fg-faint">
        Rodzic sam zmienia deklarację do godziny rozpoczęcia zajęć — trener jej nie zatwierdza.
      </p>
    </section>
  );
}
