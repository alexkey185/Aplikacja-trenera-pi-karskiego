'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, Loader2, MailPlus, UserMinus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Select } from '@/components/Select';
import type { DruzynaRola } from '@/lib/druzyny-types';
import {
  createTeamInvite,
  removeTeamCoach,
  removeTeamManager,
  revokeTeamInvite,
} from './member-actions';

type TeamMember = {
  id: string;
  email: string | null;
  name: string | null;
  rola: DruzynaRola;
  created_at: string;
};

type Invitation = {
  id: string;
  email: string;
  expires_at: string;
  rola: DruzynaRola;
};

export function DruzynaMembersManager({
  druzynaId,
  members,
  invitations,
  canInviteManagers,
}: {
  druzynaId: string;
  members: TeamMember[];
  invitations: Invitation[];
  canInviteManagers: boolean;
}) {
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<DruzynaRola>('trener');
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
        const result = await createTeamInvite(druzynaId, email, inviteRole);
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
        toast.success('Link zaproszenia został utworzony');
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Nie udało się utworzyć zaproszenia.');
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

  const removeMember = (member: TeamMember) => {
    const remove = member.rola === 'admin' ? removeTeamManager : removeTeamCoach;
    const roleLabel = member.rola === 'admin' ? 'kierownik' : 'trener';

    startTransition(async () => {
      try {
        const result = await remove(druzynaId, member.id);
        if (result.error) {
          setError(result.error);
          return;
        }
        toast.success(`${roleLabel[0].toUpperCase()}${roleLabel.slice(1)} został usunięty z drużyny`);
        window.location.reload();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : `Nie udało się usunąć: ${roleLabel}.`);
      }
    });
  };

  const revokeInvite = (invitationId: string) => {
    startTransition(async () => {
      try {
        const result = await revokeTeamInvite(druzynaId, invitationId);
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
    <section className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-2xl shadow-black/60">
      <div className="mb-5 flex items-center gap-2">
        <MailPlus className="h-4 w-4 text-green-400" />
        <h2 className="text-xs font-bold uppercase tracking-widest text-white/70">
          Kierownicy, trenerzy i zaproszenia
        </h2>
      </div>

      <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="adres@poczta.pl"
          aria-label="Adres e-mail zapraszanej osoby"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white outline-none focus:border-green-400/60"
        />
        {canInviteManagers && (
          <div className="w-full shrink-0 rounded-xl border border-white/15 bg-slate-800 px-3 sm:w-36">
            <Select
              value={inviteRole}
              onChange={(value) => {
                if (value === 'trener' || value === 'admin') setInviteRole(value);
              }}
              options={[
                { value: 'trener', label: 'Trener' },
                { value: 'admin', label: 'Kierownik' },
              ]}
            />
          </div>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-green-400 disabled:opacity-50"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
          Utwórz link
        </button>
      </form>

      <p className="mt-2 text-xs text-white/45">
        Link jest ważny 7 dni. Skopiuj go i wyślij zapraszanej osobie własnym kanałem.
        {!canInviteManagers && ' Kierownika może zaprosić tylko właściciel drużyny.'}
      </p>

      {inviteUrl && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-green-400/25 bg-green-500/10 p-3 sm:flex-row">
          <input
            readOnly
            value={inviteUrl}
            aria-label="Link zaproszenia"
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-xs text-green-100 outline-none"
          />
          <button
            type="button"
            onClick={copyInvite}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              copied
                ? 'border-green-400/50 bg-green-500/15 text-green-200'
                : 'border-green-400/30 text-green-100 hover:bg-green-500/15'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Skopiowano' : 'Kopiuj'}
          </button>
        </div>
      )}
      {copied && (
        <p role="status" aria-live="polite" className="mt-2 text-xs text-green-300">
          Link skopiowano do schowka.
        </p>
      )}

      {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}

      <div className="mt-6 space-y-2">
        {(['admin', 'trener'] as const).map((rola) => {
          const roleMembers = members.filter((member) => member.rola === rola);
          const roleLabel = rola === 'admin' ? 'kierowników' : 'trenerów';
          const roleTitle = rola === 'admin' ? 'Kierownicy' : 'Trenerzy';

          return (
            <div key={rola} className="space-y-2">
              <h3 className="pt-3 text-[10px] font-bold uppercase tracking-wider text-white/45">
                {roleTitle}
              </h3>
              {roleMembers.length === 0 ? (
                <p className="rounded-xl bg-white/[0.03] px-3 py-3 text-xs text-white/45">
                  Nie dodano jeszcze {roleLabel}.
                </p>
              ) : roleMembers.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <span className="min-w-0 truncate text-sm text-white/80">
                    {member.name || member.email || (rola === 'admin' ? 'Kierownik' : 'Trener')}
                  </span>
                  {rola === 'trener' || canInviteManagers ? (
                    <button
                      type="button"
                      onClick={() => removeMember(member)}
                      disabled={isPending}
                      aria-label={`Usuń ${member.email ?? roleTitle.toLowerCase()} z drużyny`}
                      title={`Usuwa ${member.rola === 'admin' ? 'kierownika' : 'trenera'} z tej drużyny`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-400/20 text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-[10px] text-white/40">Zarządza właściciel</span>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {invitations.length > 0 && (
        <div className="mt-6 space-y-2">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-white/45">Oczekujące zaproszenia</h3>
          {invitations.map((invitation) => (
            <div key={invitation.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-sm text-white/80">
                  {invitation.email} · {invitation.rola === 'admin' ? 'Kierownik' : 'Trener'}
                </div>
                <div className="text-[10px] text-white/40">
                  Wygasa {new Date(invitation.expires_at).toLocaleDateString('pl-PL')}
                </div>
              </div>
              {invitation.rola === 'trener' || canInviteManagers ? (
                <button
                  type="button"
                  onClick={() => revokeInvite(invitation.id)}
                  disabled={isPending}
                  aria-label={`Cofnij zaproszenie dla ${invitation.email}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/50 hover:bg-white/10 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <span className="text-[10px] text-white/40">Właściciel może cofnąć</span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
