'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

import { useModalBack } from '@/lib/modal-back';
import { useMounted } from '@/lib/use-mounted';

const MIESIACE = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
];
const DNI = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'];

const pad2 = (n: number) => String(n).padStart(2, '0');
const toISO = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const firstWeekdayMon = (y: number, m: number) => {
  const d = new Date(y, m, 1).getDay();
  return d === 0 ? 6 : d - 1;
};
const formatDisplay = (iso: string) => {
  if (!iso) return '';
  const d = parseISO(iso);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
};

const PANEL_HEIGHT = 420;
const PANEL_MIN_WIDTH = 300;
const MARGIN = 8;

export function DatePicker({
  name,
  defaultValue,
  value: controlledValue,
  onChange,
  required,
  placeholder = 'Wybierz datę',
}: {
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (iso: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const value = isControlled ? controlledValue : internalValue;

  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  useModalBack({ otwarty: open, onZamknij: () => setOpen(false) });
  const [coords, setCoords] = useState({
    top: 0,
    left: 0,
    width: 0,
    placeAbove: false,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const initialDate = value ? parseISO(value) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const dzisISO = useMemo(() => {
    const d = new Date();
    return toISO(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  const updateCoords = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const panelHeight = panelRef.current?.offsetHeight ?? PANEL_HEIGHT;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < panelHeight + 20 && rect.top > panelHeight + 20;

    // Szerokość panelu: co najmniej PANEL_MIN_WIDTH, żeby siatka 7 dni
    // się nie rozjeżdżała na wąskich przyciskach (np. w gridzie 2-kolumnowym).
    const panelWidth = Math.max(rect.width, PANEL_MIN_WIDTH);

    // Clamp lewej krawędzi, żeby panel nie wychodził poza viewport.
    const maxLeft = window.innerWidth - panelWidth - MARGIN;
    const clampedLeft = Math.max(MARGIN, Math.min(rect.left, maxLeft));

    setCoords({
      top: placeAbove ? rect.top - panelHeight - 8 : rect.bottom + 8,
      left: clampedLeft,
      width: panelWidth,
      placeAbove,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();
    const onResize = () => updateCoords();
    const onScroll = () => updateCoords();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (buttonRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const setValue = (iso: string) => {
    if (!isControlled) setInternalValue(iso);
    onChange?.(iso);
  };

  const selectDay = (d: number) => {
    const iso = toISO(viewYear, viewMonth, d);
    setValue(iso);
    setOpen(false);
  };

  const changeMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m > 11) { m = 0; y++; }
    if (m < 0) { m = 11; y--; }
    setViewMonth(m);
    setViewYear(y);
  };

  const goToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    selectDay(d.getDate());
  };

  const wyczysc = () => {
    setValue('');
    setOpen(false);
  };

  const renderDni = () => {
    const cells: React.ReactNode[] = [];
    const firstDay = firstWeekdayMon(viewYear, viewMonth);
    const totalDays = daysInMonth(viewYear, viewMonth);
    const prevMonthDays = daysInMonth(viewYear, viewMonth - 1);

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      cells.push(
        <div
          key={`prev-${d}`}
          className="aspect-square flex items-center justify-center text-xs text-fg-faint"
        >
          {d}
        </div>
      );
    }

    for (let d = 1; d <= totalDays; d++) {
      const iso = toISO(viewYear, viewMonth, d);
      const isSelected = iso === value;
      const isToday = iso === dzisISO;
      cells.push(
        <button
          key={iso}
          type="button"
          onClick={() => selectDay(d)}
          className={`flex min-h-11 aspect-square touch-manipulation items-center justify-center rounded-lg text-sm font-semibold transition-all ${
            isSelected
              ? 'bg-green-500 text-fg shadow-lg shadow-green-500/40'
              : isToday
              ? 'bg-green-500/15 text-ok border border-green-400/50'
              : 'text-fg/80 hover:bg-overlay-2 hover:text-fg'
          }`}
        >
          {d}
        </button>
      );
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      cells.push(
        <div
          key={`next-${d}`}
          className="aspect-square flex items-center justify-center text-xs text-fg-faint"
        >
          {d}
        </div>
      );
    }
    return cells;
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={value} required={required} />}

      {/* `min-w-0` na przycisku i `shrink-0` na strzałce: w układzie 2 kolumn
          (`DATA *` obok `GODZINA *`) pełna data `14.12.2026` przy 16 px nie
          wypycha już chevronu poza prawą ramkę kontrolki — tekst może się
          skurczyć, ikona zostaje w środku. `tabular-nums` trzyma równe cyfry,
          a `text-base md:text-sm` to 16 px na telefonie (Safari na iOS nie
          przybliża wtedy strony przy fokusie). */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full min-w-0 touch-manipulation items-center justify-between gap-1.5 py-2 text-left text-base text-fg md:text-sm"
      >
        <span
          className={`min-w-0 truncate tabular-nums ${
            value ? 'font-semibold' : 'text-fg-faint'
          }`}
        >
          {value ? formatDisplay(value) : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-fg-faint transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 9999,
            }}
            className="bg-surface-1 border border-line rounded-2xl shadow-2xl shadow-black/80 overflow-hidden"
          >
            <div className="flex items-center justify-between p-3 border-b border-line">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                aria-label="Poprzedni miesiąc"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-3 hover:text-fg"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center">
                <div className="text-sm font-bold text-fg">
                  {MIESIACE[viewMonth]} {viewYear}
                </div>
                <div className="text-[10px] text-fg-faint uppercase tracking-widest">
                  {viewYear === new Date().getFullYear() && viewMonth === new Date().getMonth() ? 'Bieżący miesiąc' : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => changeMonth(1)}
                aria-label="Następny miesiąc"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-overlay-1 text-fg-soft transition-colors hover:bg-overlay-3 hover:text-fg"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 px-3 pt-3 pb-1">
              {DNI.map((d) => (
                <div
                  key={d}
                  className="text-center text-[10px] font-bold text-fg-faint uppercase tracking-wider"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 px-3 pb-2">
              {renderDni()}
            </div>

            <div className="flex items-center justify-between p-3 border-t border-line bg-surface-0/40">
              <button
                type="button"
                onClick={wyczysc}
                className="inline-flex min-h-11 items-center px-1 text-xs font-semibold text-fg-muted transition-colors hover:text-fg"
              >
                Wyczyść
              </button>
              <button
                type="button"
                onClick={goToday}
                className="inline-flex min-h-11 items-center px-1 text-xs font-bold text-ok transition-colors hover:text-ok-strong"
              >
                Dziś
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}