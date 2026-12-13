'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  MailPlus,
  MessageCircle,
  ShieldCheck,
  UserMinus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { adresInstalacji, trescWiadomosciDlaRodzica, wykryjPlatforme } from '@/lib/instalacja';
import { formatujNumer, linkWhatsApp, numerRodzica, podpowiedzWhatsApp } from '@/lib/whatsapp';
import { useMounted } from '@/lib/use-mounted';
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
  /** `null`, gdy zaproszenie poszło na numer telefonu (magic link). */
  email: string | null;
  telefon: string | null;
  expires_at: string;
};

/**
 * Data w formacie `pl-PL` albo `null`, gdy baza podała coś nieparsowalnego.
 * `created_at` powiązania jest `NOT NULL`, więc `null` znaczy wyłącznie
 * uszkodzone dane — wtedy po prostu nie pokazujemy daty.
 */
function dataPolaczenia(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? null : data.toLocaleDateString('pl-PL');
}

export function OpiekunowieManager({
  zawodnikId,
  zawodnikImie,
  telefonRodzica,
  opiekunowie,
  zaproszenia,
}: {
  zawodnikId: number;
  /** Imię i nazwisko zawodnika — kontekst w wiadomości dla rodzica. */
  zawodnikImie?: string | null;
  /** `zawodnicy.kontakt_rodzica` — jedyne źródło numeru dla `wa.me`. */
  telefonRodzica?: string | null;
  opiekunowie: Opiekun[];
  zaproszenia: Zaproszenie[];
}) {
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Uwaga o mailu, gdy serwer nie ma klucza Resenda. Osobno od `error`, bo nic
   * się nie zepsuło — zaproszenie jest ważne, tylko nikt go nie dostał.
   */
  const [mailNota, setMailNota] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const mounted = useMounted();

  /**
   * Jeden numer na zawodnika — ten, który trener wpisał w karcie
   * (`zawodnicy.kontakt_rodzica`). `zawodnik_opiekunowie` nie ma kolumny
   * telefonu, więc nie da się adresować wiadomości per konto.
   */
  const numer = numerRodzica(telefonRodzica);
  const numerDoPokazania = formatujNumer(numer);

  /**
   * Wspólna ścieżka obu przycisków: tworzy zaproszenie i zwraca gotowy link
   * przez `poUtworzeniu` — jedno miejsce na błędy, schowek i toast.
   */
  const utworzZaproszenie = (
    kontakt: { email?: string | null; telefon?: string | null },
    poUtworzeniu?: (url: string) => void,
    komunikat?: string,
  ) => {
    setError(null);
    setMailNota(null);
    setInviteUrl(null);
    setCopied(false);
    setCopiedMessage(false);

    startTransition(async () => {
      try {
        const result = await createParentInvite(zawodnikId, kontakt);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (!result.url) {
          setError('Nie otrzymano linku zaproszenia.');
          return;
        }
        const pelenUrl = new URL(result.url, window.location.origin).toString();
        setInviteUrl(pelenUrl);
        setEmail('');

        // Mail nie jest warunkiem utworzenia zaproszenia, więc jego brak nie
        // może wyglądać jak błąd: link jest gotowy, tylko trzeba go dostarczyć
        // samodzielnie. Dlatego nota, a nie `error`.
        const adres = kontakt.email?.trim();
        if (result.mail === 'brak-konfiguracji' && adres) {
          setMailNota(
            `Serwer nie wysyła maili — nic nie poszło na ${adres}. `
              + 'Skopiuj link i wyślij go samodzielnie.',
          );
        }

        const czesci = [komunikat ?? 'Link zaproszenia dla rodzica został utworzony'];
        if (result.mail === 'kolejka' && adres) czesci.push(`mail wychodzi na ${adres}`);
        toast.success(czesci.join(' · '));
        poUtworzeniu?.(pelenUrl);
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Nie udało się utworzyć zaproszenia.',
        );
      }
    });
  };

  const invite = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    utworzZaproszenie({ email });
  };

  /**
   * Jeden przycisk dla trenera, który ma tylko numer: tworzy zaproszenie
   * „na numer” (uprawnia sam token) i na telefonie od razu otwiera WhatsAppa
   * z gotową wiadomością. `window.location.assign`, a nie `window.open`, bo
   * przeglądarki blokują okna otwierane po `await`, a `wa.me` i tak przełącza
   * na WhatsApp.
   *
   * Na komputerze **nie nawigujemy**: `wa.me` prowadzi tam do WhatsApp Web,
   * które bez połączonego telefonu pokazuje ekran z kodem QR — trener traci
   * wtedy widok zaproszenia, a wiadomość nigdzie się nie przygotowuje.
   * Po utworzeniu zaproszenia w tym miejscu pojawia się link „Wyślij
   * zaproszenie na WhatsApp”, więc trener sam decyduje, czy klikać.
   */
  const zaprosIWyslij = () => {
    if (!numer) return;
    // Platformę sprawdzamy przed akcją, bo od niej zależy i komunikat, i to,
    // czy w ogóle nawigujemy.
    const naKomputerze =
      wykryjPlatforme(navigator.userAgent, navigator.maxTouchPoints) === 'desktop';
    utworzZaproszenie(
      { email: email.trim() || null, telefon: numer },
      (url) => {
        const wa = linkWhatsApp(numer, trescWiadomosciDlaRodzica({
          linkInstalacji: adresInstalacji(window.location.origin),
          linkZaproszenia: url,
          zawodnik: zawodnikImie ?? null,
        }));
        if (!wa) {
          setError('Nie udało się zbudować linku do WhatsAppa.');
          return;
        }
        if (!naKomputerze) window.location.assign(wa);
      },
      naKomputerze ? 'Zaproszenie gotowe — kliknij „Wyślij zaproszenie na WhatsApp”' : undefined,
    );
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

  /**
   * Jedno źródło treści dla obu kanałów (schowek i WhatsApp): link
   * zaproszenia — o ile trener zdążył go utworzyć — kroki instalacji na
   * iPhone/Androidzie i ostrzeżenie o okienku WhatsAppa.
   */
  const zbudujTresc = () =>
    trescWiadomosciDlaRodzica({
      linkInstalacji: adresInstalacji(window.location.origin),
      linkZaproszenia: inviteUrl,
      zawodnik: zawodnikImie ?? null,
    });

  /**
   * Ten sam przycisk co „Kopiuj”, ale w schowku ląduje cała wiadomość:
   * link zaproszenia, kroki instalacji na iPhone/Androidzie i ostrzeżenie
   * o okienku WhatsAppa. Trener nie musi nic dopisywać ani tłumaczyć.
   */
  const copyMessage = async () => {
    if (!inviteUrl) return;
    const tresc = zbudujTresc();
    try {
      await navigator.clipboard.writeText(tresc);
      setCopiedMessage(true);
    } catch {
      setError('Nie udało się skopiować wiadomości. Zaznacz link i skopiuj go ręcznie.');
    }
  };

  /**
   * „Wyślij na WhatsApp” — `wa.me` otwiera czat z rodzicem i wypełnionym
   * polem wiadomości, więc trener tylko naciska „Wyślij”. Adres aplikacji
   * znamy dopiero po hydratacji (`window.location.origin`), dlatego link
   * liczymy pod `mounted`; na serwerze zostaje sam numer.
   */
  const linkWa = mounted && numer ? linkWhatsApp(numer, zbudujTresc()) : null;

  /**
   * Platforma dopiero po hydratacji — na serwerze nie ma `navigator`, a tekst
   * pod przyciskiem musi mówić prawdę o tym urządzeniu, na którym trener
   * faktycznie klika (`null` = neutralny opis wspólny dla obu).
   */
  const platforma = mounted
    ? wykryjPlatforme(navigator.userAgent, navigator.maxTouchPoints)
    : null;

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

  /**
   * Etykieta oczekującego zaproszenia: e-mail, a przy zaproszeniu „na numer”
   * (magic link) — numer z karty. `formatujNumer` zostawia `+`, żeby trener
   * od razu widział, do kogo link poleci.
   */
  const etykietaZaproszenia = (zaproszenie: Zaproszenie) =>
    zaproszenie.email ?? formatujNumer(zaproszenie.telefon) ?? 'opiekun';

  return (
    <section className="rounded-3xl border border-line bg-surface-1/80 p-4 shadow-2xl backdrop-blur-md animate-fadeIn sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 text-ok" />
        <h3 className="text-xs font-bold uppercase tracking-widest text-fg-soft">Opiekunowie</h3>
      </div>

      {/* Kolejność akcji odpowiada temu, co trener ma pod ręką: numer z karty
          jest już wpisany, więc WhatsApp jest jedynym pełnym, zielonym
          przyciskiem. E-mail zostaje niżej jako akcja drugorzędna (biała
          z ramką) — dwa równorzędne zielone przyciski kazały wybierać
          między tym samym, a e-mail wymaga przepisania adresu. */}
      {numer ? (
        <>
          {inviteUrl ? (
            <a
              href={linkWa ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              Wyślij zaproszenie na WhatsApp
            </a>
          ) : (
            <button
              type="button"
              onClick={zaprosIWyslij}
              disabled={isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ok-solid px-4 py-3 text-sm font-bold text-on-ok transition-colors hover:bg-ok-solid-hover disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <MessageCircle className="h-4 w-4" aria-hidden />
              )}
              Zaproś i wyślij na WhatsApp
            </button>
          )}
          <p className="mt-2 text-xs text-fg-muted">
            {inviteUrl ? `Czat z ${numerDoPokazania}. ` : `Zaproszenie na numer ${numerDoPokazania}. `}
            {podpowiedzWhatsApp(platforma)}
          </p>
        </>
      ) : (
        <p className="text-xs text-fg-muted">
          {telefonRodzica
            ? `Zapisany kontakt („${telefonRodzica}”) nie wygląda na numer telefonu — `
            : 'Brak telefonu rodzica — '}
          <Link
            href={`/zawodnicy/${zawodnikId}/edytuj`}
            className="font-semibold text-ok-strong hover:underline"
          >
            uzupełnij go w karcie zawodnika
          </Link>
          , a wyślemy wiadomość jednym kliknięciem.
        </p>
      )}

      <div className={numer ? 'mt-5 border-t border-line-soft pt-4' : 'mt-4'}>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          {numer ? 'Albo e-mail rodzica' : 'E-mail rodzica'}
        </p>
        <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="adres e-mail rodzica (opcjonalnie)"
            aria-label="Adres e-mail rodzica (opcjonalnie)"
            className="min-w-0 flex-1 rounded-xl border border-line bg-overlay-1 px-3 py-2.5 text-sm text-fg outline-none focus:border-ok"
          />
          <button
            type="submit"
            disabled={isPending}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-colors disabled:opacity-50 ${
              numer
                ? 'border-line bg-overlay-1 font-semibold text-fg-soft hover:bg-overlay-2 hover:text-fg'
                : 'border-ok/50 bg-ok-solid font-bold text-on-ok hover:bg-ok-solid-hover'
            }`}
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MailPlus className="h-4 w-4" aria-hidden />}
            Utwórz link
          </button>
        </form>

        {/* Jedno zdanie zamiast akapitu: trener potrzebuje dwóch faktów
            (ważność linku i zakres dostępu rodzica), reszta była notatką
            techniczną dla programisty. */}
        <p className="mt-2 text-xs text-fg-muted">
          Link ważny 7 dni — rodzic zobaczy wyłącznie dane swojego dziecka.
        </p>
      </div>

      {mailNota && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-warn/25 bg-warn/10 px-3 py-2 text-xs text-warn">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{mailNota}</span>
        </p>
      )}

      {inviteUrl && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-ok/25 bg-ok/10 p-3 sm:flex-row">
          <input
            readOnly
            value={inviteUrl}
            aria-label="Link zaproszenia dla rodzica"
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-xs text-ok-strong outline-none"
          />
          <button
            type="button"
            onClick={copyInvite}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              copied
                ? 'border-ok/50 bg-ok/15 text-ok-strong'
                : 'border-ok/30 text-ok-strong hover:bg-ok/15'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
            {copied ? 'Skopiowano' : 'Kopiuj'}
          </button>
        </div>
      )}

      {inviteUrl && (
        <>
          <button
            type="button"
            onClick={copyMessage}
            className={`mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
              copiedMessage
                ? 'border-ok/50 bg-ok/15 text-ok-strong'
                : 'border-line bg-overlay-1 text-fg-soft hover:bg-overlay-2 hover:text-fg'
            }`}
          >
            {copiedMessage ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
            {copiedMessage ? 'Wiadomość w schowku' : 'Kopiuj wiadomość z instrukcją instalacji'}
          </button>
          <p className="mt-2 text-xs text-fg-muted">
            Link, kroki dodania ikony (iPhone i Android) i ostrzeżenie o WhatsAppie — wklej całość.
          </p>
        </>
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
              <div className="min-w-0">
                <div className="truncate text-sm text-fg-soft">
                  {opiekun.name || opiekun.email || 'Rodzic'}
                </div>
                {/* Data powiązania odróżnia „rodzic jeszcze nie kliknął” od
                    „rodzic jest już podpięty” bez zaglądania w bazę. */}
                {dataPolaczenia(opiekun.created_at) && (
                  <div className="text-[10px] text-fg-faint">
                    Połączony od {dataPolaczenia(opiekun.created_at)}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => odlaczOpiekuna(opiekun)}
                disabled={isPending}
                aria-label={`Odłącz opiekuna ${opiekun.email ?? ''} od zawodnika`}
                title="Odłącza konto rodzica od tego zawodnika"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-danger/20 text-danger-strong hover:bg-danger/10 disabled:opacity-50"
              >
                <UserMinus className="h-4 w-4" aria-hidden />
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
                <div className="truncate text-sm text-fg-soft">{etykietaZaproszenia(zaproszenie)}</div>
                <div className="text-[10px] text-fg-faint">
                  Wygasa {new Date(zaproszenie.expires_at).toLocaleDateString('pl-PL')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => cofnijZaproszenie(zaproszenie.id)}
                disabled={isPending}
                aria-label={`Cofnij zaproszenie dla ${etykietaZaproszenia(zaproszenie)}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-fg-muted hover:bg-overlay-2 disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

    </section>
  );
}
