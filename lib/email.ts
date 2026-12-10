import 'server-only';

import * as Sentry from '@sentry/nextjs';
import { mailZaproszenia, type DaneMailaZaproszenia } from '@/lib/zaproszenia-mail';

/**
 * Minimalny klient Resend (REST, bez dodatkowej zależności) plus wysyłka
 * zaproszenia dla rodzica.
 *
 * Brak `RESEND_API_KEY` **nie jest błędem**: aplikacja działa dalej, a link
 * zaproszenia zostaje w karcie zawodnika do skopiowania i wysłania przez
 * WhatsApp. Dzięki temu maile można włączyć w każdej chwili, bez zmiany kodu —
 * wystarczy wkleić parę zmiennych w Vercelu.
 *
 * Wysyłka jest „best effort”: zaproszenie jest już w bazie, więc awaria Resenda
 * nie może go cofnąć ani pokazać trenerowi błędu. Trafia natomiast do Sentry,
 * bo w logach funkcji Vercela nikt jej nie zauważy.
 */

const RESEND_URL = 'https://api.resend.com/emails';

/**
 * Nadawca z domeny zweryfikowanej w Resendzie. `EMAIL_FROM` pozwala go zmienić
 * bez deployu; domyślnie adres produkcyjny, żeby dało się wysłać maila także
 * przy niepełnej konfiguracji.
 */
const DOMYSLNY_NADAWCA = 'Talent <no-reply@talentapp.pl>';

export type EmailTresc = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export function emailSkonfigurowany(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function nadawca(): string {
  return process.env.EMAIL_FROM?.trim() || DOMYSLNY_NADAWCA;
}

/**
 * Wysyła pojedynczego maila.
 *
 * @returns `true`, gdy Resend przyjął wiadomość; `false` przy braku klucza,
 * pustym adresacie albo błędzie API.
 */
export async function wyslijEmail(tresc: EmailTresc): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.info('[email] pominięto — brak RESEND_API_KEY');
    return false;
  }
  if (!tresc.to) return false;

  try {
    const odpowiedz = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: nadawca(),
        to: [tresc.to],
        subject: tresc.subject,
        text: tresc.text,
        ...(tresc.html ? { html: tresc.html } : {}),
      }),
    });

    if (!odpowiedz.ok) {
      const szczegoly = await odpowiedz.text().catch(() => '');
      console.error('[email] Resend odrzucił wiadomość:', odpowiedz.status, szczegoly);
      Sentry.captureException(new Error(`[email] Resend ${odpowiedz.status}`), {
        tags: { obszar: 'email', etap: 'wysylka' },
        extra: { szczegoly: szczegoly.slice(0, 500) },
      });
      return false;
    }

    return true;
  } catch (err) {
    console.error('[email] wyjątek przy wysyłce:', err);
    Sentry.captureException(err, { tags: { obszar: 'email', etap: 'wysylka' } });
    return false;
  }
}

/**
 * Mail z zaproszeniem do drużyny. Treść składa `lib/zaproszenia-mail.ts`
 * (czysta funkcja, pokryta testami), a adresatem jest adres z zaproszenia —
 * ten sam, do którego `accept_team_invite` przypisze link.
 */
export async function wyslijZaproszenieMailowe(dane: DaneMailaZaproszenia): Promise<boolean> {
  const mail = mailZaproszenia(dane);
  return wyslijEmail({
    to: dane.email,
    subject: mail.temat,
    text: mail.tekst,
    html: mail.html,
  });
}
