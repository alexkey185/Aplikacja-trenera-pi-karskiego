'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

import { useModalBack } from '@/lib/modal-back';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export function TimePicker({
  name,
  defaultValue = '18:00',
}: {
  name: string;
  defaultValue?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  useModalBack({ otwarty: open, onZamknij: () => setOpen(false) });
  const [hour, minute] = value.split(':');
  const ref = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  // Zamknij przy kliknięciu poza
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  // Po otwarciu - przewiń do aktualnie wybranych wartości
  useEffect(() => {
    if (!open) return;
    setTimeout(() => {
      const h = hourListRef.current?.querySelector(
        `[data-value="${hour}"]`
      ) as HTMLElement | null;
      const m = minuteListRef.current?.querySelector(
        `[data-value="${minute}"]`
      ) as HTMLElement | null;
      h?.scrollIntoView({ block: 'center' });
      m?.scrollIntoView({ block: 'center' });
    }, 30);
  }, [open, hour, minute]);

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <input type="hidden" name={name} value={value} />

      {/* Ta sama geometria co `DatePicker` i `Select`: `min-w-0` na przycisku,
          `shrink-0` na strzałce, 16 px na telefonie i równa wysokość `min-h-11`
          z obramowanym kontenerem `FormField`. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-1.5 py-2 text-left text-base text-fg md:text-sm"
      >
        <span className="min-w-0 truncate whitespace-nowrap font-semibold tabular-nums">
          {value}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-fg-faint transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-surface-1 border border-line rounded-2xl shadow-2xl shadow-black/80 overflow-hidden flex">
          {/* Godziny */}
          <div
            ref={hourListRef}
            className="w-16 h-56 overflow-y-auto py-2"
          >
            {HOURS.map((h) => (
              <button
                key={h}
                type="button"
                data-value={h}
                onClick={() => setValue(`${h}:${minute}`)}
                className={`flex min-h-11 w-full items-center justify-center py-1.5 text-sm font-semibold tabular-nums transition-colors ${
                  h === hour
                    ? 'bg-green-500/20 text-ok'
                    : 'text-fg-soft hover:bg-overlay-1 hover:text-fg'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          {/* Separator */}
          <div className="w-px bg-overlay-2" />

          {/* Minuty */}
          <div
            ref={minuteListRef}
            className="w-16 h-56 overflow-y-auto py-2"
          >
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                data-value={m}
                onClick={() => setValue(`${hour}:${m}`)}
                className={`flex min-h-11 w-full items-center justify-center py-1.5 text-sm font-semibold tabular-nums transition-colors ${
                  m === minute
                    ? 'bg-green-500/20 text-ok'
                    : 'text-fg-soft hover:bg-overlay-1 hover:text-fg'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}