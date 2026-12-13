'use client';

import { AlertCircle, type LucideIcon } from 'lucide-react';

type AuthFieldProps = {
  icon: LucideIcon;
  label: string;
  name: string;
  id: string;
  type?: 'email' | 'password' | 'text' | 'tel';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
  labelRight?: React.ReactNode;
  /**
   * Pole tylko do odczytu — używane przy rejestracji z zaproszenia, gdzie
   * adres jest już przypisany do zaproszenia. Wygląda wtedy jak wyraźnie
   * wyłączone, a nie jak zwykłe pole, które „nie chce się wpisać”.
   */
  readOnly?: boolean;
  /** Krótkie wyjaśnienie pod polem (np. skąd pochodzi adres). */
  hint?: string;
};

export function AuthField({
  icon: Icon,
  label,
  name,
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
  labelRight,
  readOnly = false,
  hint,
}: AuthFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const hasError = !!error;
  const opisane = hasError ? errorId : hint ? hintId : undefined;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-fg-soft"
        >
          <Icon className="h-3.5 w-3.5 text-ok" aria-hidden />
          {label}
        </label>
        {labelRight}
      </div>

      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        aria-invalid={hasError}
        aria-readonly={readOnly || undefined}
        aria-describedby={opisane}
        spellCheck={false} // <-- WYŁĄCZA CZERWONĄ FALKĘ
        autoCapitalize="none" // <-- Zapobiega wielkiej literze na początku na telefonach
        // `text-base` na telefonie to 16 px — mniej wywołuje auto-zoom Safari
        // przy fokusie (iOS nie pozwala go potem odkręcić). Na desktopie
        // wracamy do 14 px, żeby karta nie wyglądała jak powiększona.
        className={`min-h-[48px] w-full rounded-xl border px-4 py-3 text-base text-fg outline-none transition-colors placeholder:text-fg-faint md:text-sm ${
          readOnly
            ? 'cursor-not-allowed select-all border-line bg-surface-3 text-fg-muted'
            : hasError
              ? 'border-danger/70 bg-danger/5 focus:border-danger focus:ring-2 focus:ring-danger/25'
              : 'border-line-strong bg-surface-2 focus:border-ok focus:ring-2 focus:ring-ok/25'
        }`}
      />

      {hint && !hasError && (
        <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-fg-muted">
          {hint}
        </p>
      )}

      {hasError && (
        <div
          id={errorId}
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-[11px] text-danger-strong animate-fadeIn"
        >
          <AlertCircle className="h-3 w-3 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}