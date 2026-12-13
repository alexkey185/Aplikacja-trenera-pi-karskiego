'use client';

import { useState, useTransition } from 'react';
import { usunZawodnika } from './actions';
import { Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';

export function DeleteButton({
  id,
  compact = false,
}: {
  id: number;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    setOpen(false);
    startTransition(async () => {
      const fd = new FormData();
      fd.append('id', String(id));
      await usunZawodnika(fd);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={isPending}
        title="Usuń zawodnika"
        aria-label="Usuń zawodnika"
        className={
          compact
            ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-danger/30 bg-danger/10 text-danger backdrop-blur-md transition-colors hover:border-danger/60 hover:bg-danger/20 hover:text-danger-strong disabled:cursor-wait disabled:opacity-70'
            : 'group flex items-center justify-center gap-2 rounded-2xl border border-line-strong bg-danger px-6 py-3.5 font-bold text-surface-0 transition-all hover:-translate-y-0.5 hover:opacity-90 hover:shadow-xl disabled:cursor-wait disabled:opacity-70'
        }
      >
        <Trash2
          className={
            compact
              ? 'h-4 w-4'
              : 'h-4 w-4 transition-transform group-hover:scale-110'
          }
        />
        {!compact && (isPending ? 'Usuwanie...' : 'Usuń')}
      </button>

      <ConfirmDialog
        open={open}
        title="Usunąć zawodnika?"
        message={
          <>
            Zawodnik zostanie usunięty razem z całą historią obecności.
            <br />
            <br />
            <span style={{ color: 'var(--color-danger)' }}>Tej operacji nie można cofnąć.</span>
          </>
        }
        confirmLabel="Usuń"
        variant="danger"
        onCancel={() => setOpen(false)}
        onConfirm={handleDelete}
      />
    </>
  );
}