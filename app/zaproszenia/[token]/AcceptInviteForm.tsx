'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import {
  acceptTeamInvite,
  wylogujDoAuthZaproszenia,
  type AcceptInviteState,
} from './actions';

export function AcceptInviteForm({
  token,
  requiresConsent,
  autoSubmit = false,
  isParent = false,
  invitedEmail = null,
}: {
  token: string;
  requiresConsent: boolean;
  autoSubmit?: boolean;
  isParent?: boolean;
  /** Adres z zaproszenia — prefill po wylogowaniu z niewłaściwego konta. */
  invitedEmail?: string | null;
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

  /**
   * RPC waliduje e-mail jeszcze raz, po stronie bazy. Jeśli konto zmieniło
   * adres albo strona zdążyła się zestarzeć, formularz dostaje konkretny
   * komunikat — wtedy zamiast samego tekstu dajemy też przycisk wylogowania.
   * Bez niego użytkownik zostawał w ślepym zaułku: „zaloguj się na właściwy
   * adres”, ale bez drogi do formularza logowania.
   */
  const bladEmail =
    typeof state?.error === 'string' && /adres e-mail/i.test(state.error);

  return (
    <div className="space-y-3">
      <form ref={formRef} action={formAction} className="space-y-4">
        {requiresConsent && (
          <label className="flex items-start gap-3 rounded-xl border border-line bg-overlay-1 p-3 text-xs leading-relaxed text-fg-soft">
            <input
              type="checkbox"
              name="acceptLegal"
              required
              className="mt-0.5 h-4 w-4 accent-ok-solid"
            />
            <span>
              Akceptuję{' '}
              <Link href="/regulamin" target="_blank" rel="noreferrer" className="text-ok-strong underline">
                Regulamin
              </Link>{' '}
              i{' '}
              <Link href="/prywatnosc" target="_blank" rel="noreferrer" className="text-ok-strong underline">
                Politykę prywatności
              </Link>
              .
            </span>
          </label>
        )}

        {state?.error && <p role="alert" className="text-sm text-danger-strong">{state.error}</p>}
        {autoSubmit && isPending && (
          <p role="status" className="text-sm text-fg-muted">
            {isParent ? 'Łączymy konto z kartą zawodnika…' : 'Przypisujemy konto do drużyny…'}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isParent
            ? isPending
              ? 'Łączenie z dzieckiem…'
              : 'Połącz z kontem dziecka'
            : isPending
              ? 'Dołączanie do drużyny…'
              : 'Dołącz do drużyny'}
        </button>
      </form>

      {bladEmail && (
        <form
          action={wylogujDoAuthZaproszenia.bind(
            null,
            token,
            'login',
            isParent ? 'rodzic' : null,
            invitedEmail,
          )}
        >
          <button
            type="submit"
            className="w-full rounded-xl border border-line px-4 py-3 text-center text-sm font-semibold text-fg-soft hover:bg-overlay-1"
          >
            Wyloguj się i zaloguj na właściwe konto
          </button>
        </form>
      )}
    </div>
  );
}
