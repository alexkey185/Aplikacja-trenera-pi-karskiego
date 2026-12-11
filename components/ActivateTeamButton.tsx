'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { zmienAktywnaDruzyne } from '@/app/(app)/actions';

export function ActivateTeamButton({ teamId }: { teamId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const activate = () => {
    startTransition(async () => {
      try {
        const wynik = await zmienAktywnaDruzyne(teamId);
        if (wynik?.error) {
          toast.error('Nie udało się zmienić drużyny', { description: wynik.error });
          return;
        }
        toast.success('Zmieniono aktywną drużynę');
        router.refresh();
      } catch (error) {
        toast.error('Nie udało się zmienić drużyny', {
          description: error instanceof Error ? error.message : 'Spróbuj ponownie.',
        });
      }
    });
  };

  return (
    <button
      type="button"
      onClick={activate}
      disabled={isPending}
      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-green-400/20 bg-green-500/10 px-3 py-2.5 text-xs font-bold text-ok-strong transition-colors hover:bg-green-500/20 disabled:cursor-wait disabled:opacity-60 md:hidden"
    >
      {isPending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Ustawiam aktywną drużynę...
        </>
      ) : (
        <>
          <Check className="h-4 w-4" />
          Ustaw jako aktywną
        </>
      )}
    </button>
  );
}
