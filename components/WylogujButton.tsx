'use client';

import { useState } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { wyloguj } from '@/lib/auth-akcje';

type Props = {
  className?: string;
};

/**
 * Wylogowanie z potwierdzeniem.
 *
 * Potwierdzenie nie jest ozdobnikiem: przycisk stoi w karcie ustawień, ale
 * jedno dotknięcie na telefonie nie powinno kończyć sesji.
 *
 * Komponent obsługuje oba panele (trenera i rodzica), żeby nie było dwóch
 * implementacji wylogowania. W nagłówku panelu rodzica go nie ma — pełny
 * przycisk w `/rodzic/ustawienia` wystarcza, a ikona obok logo zbierała
 * przypadkowe dotknięcia.
 */
export function WylogujButton({ className = '' }: Props) {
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3.5 rounded-2xl text-sm transition-all ${className}`}
      >
        <LogOut className="w-4 h-4" />
        Wyloguj się
      </button>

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
