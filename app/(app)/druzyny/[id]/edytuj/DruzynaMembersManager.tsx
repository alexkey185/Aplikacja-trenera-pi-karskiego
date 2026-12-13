'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, Loader2, Mail, MailPlus, UserMinus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Select } from '@/components/Select';
import { zbudujMailtoZaproszeniaKadry } from '@/lib/zaproszenia';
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

// Eksport dla strony, która mapuje surowe wiersze z bazy (kolumny nullable)
// na widok — bez tego typy rozjeżdżają się przy zmianach schematu.
export type { TeamMember, Invitation };

export function DruzynaMembersManager({
  druzynaId,
  druzynaNazwa,
  zapraszajacy,
  members,
  invitations,
  canInviteManagers,
}: {
  druzynaId: string;
  /** Nazwa drużyny — trafia do tematu i treści maila z zaproszeniem. */
  druzynaNazwa: string;
  /** Imię i nazwisko osoby wysyłającej zaproszenie (może być `null`). */
  zapraszajacy?: string | null;
  members: TeamMember[];
  invitations: Invitation[];
  canInviteManagers: boolean;
}) {
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<DruzynaRola>('trener');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  // Po utworzeniu linku pole `email` jest czyszczone, ale do maila i kopiowanej
  // wiadomości nadal potrzebujemy adresu i roli — trzymamy je osobno.
  const [ostatnieZaproszenie, setOstatnieZaproszenie] = useState<{
    email: string;
    rola: DruzynaRola;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const zaproszenieMailto = inviteUrl && ostatnieZaproszenie
    ? zbudujMailtoZaproszeniaKadry({
        email: ostatnieZaproszenie.email,
        druzyna: druzynaNazwa,
        rola: ostatnieZaproszenie.rola === 'admin' ? 'admin' : 'trener',
        linkZaproszenia: inviteUrl,
        zapraszajacy,
      })
    : null;

  const invite = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInviteUrl(null);
    setOstatnieZaproszenie(null);
    setCopied(false);
    setCopiedMessage(false);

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
        setOstatnieZaproszenie({ email: email.trim().toLowerCase(), rola: inviteRole });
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
      setCopiedMessage(false);
    } catch {
      setError('Nie udało się skopiować linku. Zaznacz go i skopiuj ręcznie.');
    }
  };

  /**
   * Kopiuje **całą wiadomość** (temat + treść), a nie sam URL. Goły adres
   * wklejony do czatu albo maila wygląda dla filtrów jak podejrzany skrót;
   * gotowa wiadomość ma powitanie, kontekst drużyny i instrukcję.
   */
  const copyMessage = async () => {
    if (!zaproszenieMailto) return;
    try {
      await navigator.clipboard.writeText(
        `${zaproszenieMailto.temat}\n\n${zaproszenieMailto.tekst}`,
      );
      setCopiedMessage(true);
      setCopied(false);
    } catch {
      setError('Nie udało się skopiować wiadomości. Zaznacz ją i skopiuj ręcznie.');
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
    <section className="rounded-3xl border border-line bg-surface-1/80 p-6 shadow-2xl shadow-black/60">
      <div className="mb-5 flex items-center gap-2">
        <MailPlus className="h-4 w-4 text-ok" />
        <h2 className="text-xs font-bold uppercase tracking-widest text-fg-soft">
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
          className="min-w-0 flex-1 rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg outline-none focus:border-green-400/60"
        />
        {canInviteManagers && (
          <div className="w-full shrink-0 rounded-xl border border-line bg-surface-2 px-3 sm:w-36">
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
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 py-2.5 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-50"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
          Utwórz link
        </button>
      </form>

      <p className="mt-2 text-xs text-fg-muted">
        Link jest ważny 7 dni. Wyślij go e-mailem albo skopiuj gotową wiadomość —
        sam adres URL bywa oznaczany jako spam.
        {!canInviteManagers && ' Kierownika może zaprosić tylko właściciel drużyny.'}
      </p>

      {inviteUrl && (
        <div className="mt-4 rounded-xl border border-green-400/25 bg-green-500/10 p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={inviteUrl}
              aria-label="Link zaproszenia"
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent text-xs text-ok-soft outline-none"
            />
            <button
              type="button"
              onClick={copyInvite}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                copied
                  ? 'border-green-400/50 bg-green-500/15 text-ok-soft'
                  : 'border-green-400/30 text-ok-soft hover:bg-green-500/15'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Skopiowano' : 'Kopiuj link'}
            </button>
          </div>

          {/* Mailto + kopiowanie całej wiadomości. Bez `target="_blank"`:
              `mailto:` ma otworzyć klienta poczty, a nie kolejną kartę. */}
          {zaproszenieMailto && (
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <a
                href={zaproszenieMailto.href}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ok-solid px-3 py-2 text-xs font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden />
                Wyślij e-mailem
              </a>
              <button
                type="button"
                onClick={copyMessage}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs font-semibold text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
              >
                {copiedMessage ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedMessage ? 'Skopiowano wiadomość' : 'Kopiuj treść'}
              </button>
            </div>
          )}

          <p className="mt-2 text-[11px] leading-relaxed text-ok-soft">
            Wiadomość ma temat z nazwą drużyny i jeden wydzielony link — trafia
            do skrzynki rzadziej niż sam adres.
          </p>
        </div>
      )}
      {copiedMessage && (
        <p role="status" aria-live="polite" className="mt-2 text-xs text-ok-strong">
          Gotowa wiadomość (temat + treść) jest w schowku — wklej ją w mailu.
        </p>
      )}
      {copied && !copiedMessage && (
        <p role="status" aria-live="polite" className="mt-2 text-xs text-ok-strong">
          Link skopiowano do schowka.
        </p>
      )}

      {error && <p role="alert" className="mt-3 text-xs text-danger-strong">{error}</p>}

      <div className="mt-6 space-y-2">
        {(['admin', 'trener'] as const).map((rola) => {
          const roleMembers = members.filter((member) => member.rola === rola);
          const roleLabel = rola === 'admin' ? 'kierowników' : 'trenerów';
          const roleTitle = rola === 'admin' ? 'Kierownicy' : 'Trenerzy';

          return (
            <div key={rola} className="space-y-2">
              <h3 className="pt-3 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                {roleTitle}
              </h3>
              {roleMembers.length === 0 ? (
                <p className="rounded-xl bg-overlay-1 px-3 py-3 text-xs text-fg-muted">
                  Nie dodano jeszcze {roleLabel}.
                </p>
              ) : roleMembers.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl bg-overlay-1 px-3 py-2.5">
                  <span className="min-w-0 truncate text-sm text-fg/80">
                    {member.name || member.email || (rola === 'admin' ? 'Kierownik' : 'Trener')}
                  </span>
                  {rola === 'trener' || canInviteManagers ? (
                    <button
                      type="button"
                      onClick={() => removeMember(member)}
                      disabled={isPending}
                      aria-label={`Usuń ${member.email ?? roleTitle.toLowerCase()} z drużyny`}
                      title={`Usuwa ${member.rola === 'admin' ? 'kierownika' : 'trenera'} z tej drużyny`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-400/20 text-danger-strong hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-[10px] text-fg-faint">Zarządza właściciel</span>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {invitations.length > 0 && (
        <div className="mt-6 space-y-2">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-fg-muted">Oczekujące zaproszenia</h3>
          {invitations.map((invitation) => (
            <div key={invitation.id} className="flex items-center justify-between gap-3 rounded-xl bg-overlay-1 px-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-sm text-fg/80">
                  {invitation.email} · {invitation.rola === 'admin' ? 'Kierownik' : 'Trener'}
                </div>
                <div className="text-[10px] text-fg-faint">
                  Wygasa {new Date(invitation.expires_at).toLocaleDateString('pl-PL')}
                </div>
              </div>
              {invitation.rola === 'trener' || canInviteManagers ? (
                <button
                  type="button"
                  onClick={() => revokeInvite(invitation.id)}
                  disabled={isPending}
                  aria-label={`Cofnij zaproszenie dla ${invitation.email}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-fg-muted hover:bg-overlay-2 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <span className="text-[10px] text-fg-faint">Właściciel może cofnąć</span>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
