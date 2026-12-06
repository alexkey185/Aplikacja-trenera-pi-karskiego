'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, Loader2, MailPlus, ShieldCheck, UserMinus, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  createParentInvite,
  removePlayerGuardian,
  revokeParentInvite,
} from './opiekun-actions';

type Opiekun = {
  id: string;
  email: string | null;
  name: string | null;
  created_at: string;
};

type Zaproszenie = {
  id: string;
  email: string;
  expires_at: string;
};

export function OpiekunowieManager({
  zawodnikId,
  opiekunowie,
  zaproszenia,
}: {
  zawodnikId: number;
  opiekunowie: Opiekun[];
  zaproszenia: Zaproszenie[];
}) {
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const invite = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInviteUrl(null);
    setCopied(false);

    startTransition(async () => {
      try {
        const result = await createParentInvite(zawodnikId, email);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (!result.url) {
          setError('Nie otrzymano linku zaproszenia.');
          return;
        }
        setInviteUrl(new URL(result.url, window.location.origin).toString());
        setEmail('');
        toast.success('Link zaproszenia dla rodzica został utworzony');
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Nie udało się utworzyć zaproszenia.',
        );
      }
    });
  };

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setError('Nie udało się skopiować linku. Zaznacz go i skopiuj ręcznie.');
    }
  };

  const odlaczOpiekuna = (opiekun: Opiekun) => {
    startTransition(async () => {
      try {
        const result = await removePlayerGuardian(zawodnikId, opiekun.id);
        if (result.error) {
          setError(result.error);
          return;
        }
        toast.success('Opiekun został odłączony od zawodnika');
        window.location.reload();
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Nie udało się odłączyć opiekuna.',
        );
      }
    });
  };

  const cofnijZaproszenie = (invitationId: string) => {
    startTransition(async () => {
      try {
        const result = await revokeParentInvite(zawodnikId, invitationId);
        if (result.error) {
          setError(result.error);
          return;
        }
        toast.success('Zaproszenie zostało cofnięte');
        window.location.reload();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Nie udało się cofnąć zaproszenia.');
      }
    });
  };

  return (
    <section className="rounded-3xl border border-line bg-surface-1/80 p-6 shadow-2xl shadow-black/60 animate-fadeIn">
      <div className="mb-4 flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 text-ok" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Opiekunowie</h3>
      </div>

      <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="adres e-mail rodzica"
          aria-label="Adres e-mail rodzica"
          className="min-w-0 flex-1 rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg outline-none focus:border-green-400/60"
        />
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-fg transition-colors hover:bg-green-400 disabled:opacity-50"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
          Utwórz link
        </button>
      </form>

      <p className="mt-2 text-xs text-fg-muted">
        Link jest ważny 7 dni. Rodzic po zalogowaniu widzi tylko to dziecko — bez dostępu do
        kadry, notatek i statystyk drużyny.
      </p>

      {inviteUrl && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-green-400/25 bg-green-500/10 p-3 sm:flex-row">
          <input
            readOnly
            value={inviteUrl}
            aria-label="Link zaproszenia dla rodzica"
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-xs text-ok-soft outline-none"
          />
          <button
            type="button"
            onClick={copyInvite}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              copied
                ? 'border-green-400/50 bg-green-500/15 text-ok-soft'
                : 'border-green-400/30 text-ok-soft hover:bg-green-500/15'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Skopiowano' : 'Kopiuj'}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs text-danger-strong">
          {error}
        </p>
      )}

      <div className="mt-5 space-y-2">
        <h4 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Powiązane konta
        </h4>
        {opiekunowie.length === 0 ? (
          <p className="rounded-xl bg-overlay-1 px-3 py-3 text-xs text-fg-muted">
            Żaden rodzic nie jest jeszcze powiązany z tym zawodnikiem.
          </p>
        ) : (
          opiekunowie.map((opiekun) => (
            <div
              key={opiekun.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-overlay-1 px-3 py-2.5"
            >
              <span className="min-w-0 truncate text-sm text-fg/80">
                {opiekun.name || opiekun.email || 'Rodzic'}
              </span>
              <button
                type="button"
                onClick={() => odlaczOpiekuna(opiekun)}
                disabled={isPending}
                aria-label={`Odłącz opiekuna ${opiekun.email ?? ''} od zawodnika`}
                title="Odłącza konto rodzica od tego zawodnika"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-400/20 text-danger-strong hover:bg-red-500/10 disabled:opacity-50"
              >
                <UserMinus className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {zaproszenia.length > 0 && (
        <div className="mt-5 space-y-2">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Oczekujące zaproszenia
          </h4>
          {zaproszenia.map((zaproszenie) => (
            <div
              key={zaproszenie.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-overlay-1 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm text-fg/80">{zaproszenie.email}</div>
                <div className="text-[10px] text-fg-faint">
                  Wygasa {new Date(zaproszenie.expires_at).toLocaleDateString('pl-PL')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => cofnijZaproszenie(zaproszenie.id)}
                disabled={isPending}
                aria-label={`Cofnij zaproszenie dla ${zaproszenie.email}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-fg-muted hover:bg-overlay-2 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

    </section>
  );
}
