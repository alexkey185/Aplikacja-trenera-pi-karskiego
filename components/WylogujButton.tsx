'use client';

import { useState } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { wyloguj } from '@/lib/auth-akcje';

type Props = {
  /** `true` = kwadratowa ikona do nagłówka (panel rodzica). */
  kompakt?: boolean;
  className?: string;
};

/**
 * Wylogowanie z potwierdzeniem.
 *
 * Potwierdzenie nie jest ozdobnikiem: w panelu rodzica przycisk stoi w nagłówku
 * obok nawigacji, więc na telefonie łatwo w niego trafić przypadkiem.
 * Ten sam komponent obsługuje oba warianty wyglądu, żeby panel trenera i panel
 * rodzica nie miały dwóch różnych implementacji wylogowania.
 */
export function WylogujButton({ kompakt = false, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Akcja kończy się `redirect('/auth/login')`, więc nie ma stanu sukcesu —
  // po potwierdzeniu spinner kreci się do przejścia na ekran logowania.
  const potwierdz = async () => {
    setLoading(true);
    await wyloguj();
  };

  return (
    <>
      {kompakt ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Wyloguj się"
          title="Wyloguj się"
          className={`flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg-soft transition-colors hover:bg-surface-1 hover:text-fg ${className}`}
        >
          <LogOut className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`w-full flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3.5 rounded-2xl text-sm transition-all ${className}`}
        >
          <LogOut className="w-4 h-4" />
          Wyloguj się
        </button>
      )}

      <ConfirmDialog
        open={open}
        variant="info"
        title="Wylogować się?"
        confirmLabel={loading ? 'Wylogowywanie...' : 'Wyloguj'}
        cancelLabel="Zostań"
        loading={loading}
        message={
          <span className="flex items-center gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Zakończysz sesję na tym urządzeniu i wrócisz do ekranu logowania.
          </span>
        }
        onCancel={() => {
          if (!loading) setOpen(false);
        }}
        onConfirm={potwierdz}
      />
    </>
  );
}
