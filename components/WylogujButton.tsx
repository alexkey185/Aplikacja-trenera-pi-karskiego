'use client';

import { useState } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { wyloguj } from '@/lib/auth-akcje';
import { wyczyscKolejke } from '@/lib/offline-obecnosc';

type Props = {
  className?: string;
  isDemo?: boolean;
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
export function WylogujButton({ className = '', isDemo = false }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Akcja kończy się redirectem (`/` dla demo, `/auth/login` dla zwykłego
  // konta), więc nie ma stanu sukcesu — po potwierdzeniu spinner kręci się
  // do przejścia na docelowy ekran.
  const potwierdz = async () => {
    setLoading(true);
    // Wspólny telefon: kolejka obecności nie może przejść na następne konto.
    wyczyscKolejke();
    await wyloguj();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-overlay-1 py-3.5 text-sm font-semibold text-fg-soft transition-all hover:border-line-strong hover:bg-overlay-2 hover:text-fg ${className}`}
      >
        <LogOut className="w-4 h-4" />
        {isDemo ? 'Zakończ demo' : 'Wyloguj się'}
      </button>

      <ConfirmDialog
        open={open}
        variant="info"
        title={isDemo ? 'Zakończyć demo?' : 'Wylogować się?'}
        confirmLabel={
          isDemo
            ? loading
              ? 'Kończenie...'
              : 'Zakończ demo'
            : loading
              ? 'Wylogowywanie...'
              : 'Wyloguj'
        }
        cancelLabel="Zostań"
        loading={loading}
        message={
          <span className="flex items-center gap-2">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isDemo
              ? 'Zakończysz sesję demo i wrócisz na stronę główną.'
              : 'Zakończysz sesję na tym urządzeniu i wrócisz do ekranu logowania.'}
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
