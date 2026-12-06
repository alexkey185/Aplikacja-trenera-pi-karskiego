import 'server-only';

/**
 * Minimalny klient Resend (REST, bez dodatkowej zależności).
 *
 * Brak `RESEND_API_KEY` nie jest błędem — aplikacja działa dalej,
 * tylko zamiast e-maila zostaje powiadomienie w aplikacji i push.
 * Dzięki temu można włączyć e-maile w każdej chwili, bez zmiany kodu.
 */

const RESEND_URL = 'https://api.resend.com/emails';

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
  return process.env.EMAIL_FROM?.trim() || 'Talent <no-reply@talentapp.pl>';
}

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
      return false;
    }

    return true;
  } catch (err) {
    console.error('[email] wyjątek przy wysyłce:', err);
    return false;
  }
}
