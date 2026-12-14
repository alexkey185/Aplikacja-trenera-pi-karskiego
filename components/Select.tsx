'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

type Opcja = { value: string; label: string };

export function Select({
  name,
  options,
  defaultValue,
  value: controlledValue,
  onChange,
  placeholder = 'Wybierz...',
}: {
  name?: string;
  options: Opcja[];
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const value = isControlled ? controlledValue : internalValue;

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const wybrana = options.find((o) => o.value === value);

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

  const selectValue = (v: string) => {
    if (!isControlled) setInternalValue(v);
    onChange?.(v);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative w-full min-w-0">
      {name && <input type="hidden" name={name} value={value} />}

      {/* `min-h-11` na telefonie = ta sama wysokość co `DatePicker` i
          `TimePicker` w obramowanym kontenerze `FormField`; `min-w-0` +
          `truncate` nie pozwalają długiej etykiecie wypchnąć strzałki. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-1.5 py-2 text-left text-base text-fg md:min-h-0 md:text-sm"
      >
        <span className={`min-w-0 truncate ${wybrana ? 'font-semibold' : 'text-fg-faint'}`}>
          {wybrana?.label ?? placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-fg-faint transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface-1 border border-line rounded-2xl shadow-2xl shadow-black/80 overflow-hidden z-50">
          <div className="max-h-72 overflow-y-auto">
            {options.map((o) => {
              const isSelected = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => selectValue(o.value)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 transition-colors text-left ${
                    isSelected
                      ? 'bg-green-500/10 border-l-2 border-green-500'
                      : 'hover:bg-overlay-1'
                  }`}
                >
                  <span
                    className={`flex-1 text-sm font-semibold ${
                      isSelected ? 'text-ok' : 'text-fg/90'
                    }`}
                  >
                    {o.label}
                  </span>
                  {isSelected && (
                    <Check
                      className="w-4 h-4 text-ok flex-shrink-0"
                      strokeWidth={3}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}