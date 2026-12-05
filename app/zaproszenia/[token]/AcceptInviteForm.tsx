'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { acceptTeamInvite, type AcceptInviteState } from './actions';

export function AcceptInviteForm({
  token,
  requiresConsent,
  autoSubmit = false,
}: {
  token: string;
  requiresConsent: boolean;
  autoSubmit?: boolean;
}) {
  const action = acceptTeamInvite.bind(null, token);
  const [state, formAction, isPending] = useActionState<AcceptInviteState, FormData>(
    action,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const autoSubmitTriggered = useRef(false);

  useEffect(() => {
    if (!autoSubmit || autoSubmitTriggered.current) return;
    autoSubmitTriggered.current = true;
    formRef.current?.requestSubmit();
  }, [autoSubmit]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {requiresConsent && (
        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-white/70">
          <input
            type="checkbox"
            name="acceptLegal"
            required
            className="mt-0.5 h-4 w-4 accent-green-500"
          />
          <span>
            Akceptuję{' '}
            <Link href="/regulamin" target="_blank" rel="noreferrer" className="text-green-300 underline">
              Regulamin
            </Link>{' '}
            i{' '}
            <Link href="/prywatnosc" target="_blank" rel="noreferrer" className="text-green-300 underline">
              Politykę prywatności
            </Link>
            .
          </span>
        </label>
      )}

      {state?.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      {autoSubmit && isPending && (
        <p role="status" className="text-sm text-white/65">
          Przypisujemy konto do drużyny…
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-500 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-green-400 disabled:opacity-50"
      >
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isPending ? 'Dołączanie do drużyny…' : 'Dołącz do drużyny'}
      </button>
    </form>
  );
}
