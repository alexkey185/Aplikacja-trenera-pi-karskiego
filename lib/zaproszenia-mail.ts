/**
 * Treść maila z zaproszeniem dla rodzica.
 *
 * Funkcje są czyste (żadnego `server-only`, żadnego `fetch`), więc testują się
 * w Node — tak samo jak `lib/instalacja.ts`, z którego bierzemy blok instalacji.
 * Samą wysyłką zajmuje się `lib/email.ts`.
 *
 * Mail jest **uzupełnieniem** wiadomości na WhatsApp, nie zamiennikiem: ten sam
 * link i ta sama instrukcja, więc trener nie musi nic przepisywać. Jest jednak
 * jedna różnica, której czat nie ma — gdy zaproszenie ma adres e-mail,
 * `accept_team_invite` porównuje go z kontem (`…zaproszenia_numer_jako_kanal.sql`).
 * Literówka w adresie oznacza więc link, którego nikt nie odbierze, dlatego
 * mail mówi o przypisaniu do adresu wprost.
 */

import { trescWiadomosciDlaRodzica } from './instalacja';

export type DaneMailaZaproszenia = {
  /** Adres, na który leci mail — i do którego przypisane jest zaproszenie. */
  email: string;
  /** Imię i nazwisko zawodnika (bez odmiany przez przypadki). */
  zawodnik?: string | null;
  /** Nazwa drużyny — kontekst, którego nie ma w wiadomości WhatsApp. */
  druzyna?: string | null;
  /** Absolutny link zaproszenia (`https://…/zaproszenia/<token>`). */
  linkZaproszenia: string;
  /** Absolutny adres `/instalacja`. */
  linkInstalacji: string;
  /**
   * Ile dni link pozostaje ważny. Podaje akcja z `INVITE_TTL_MS`, żeby liczba
   * dni nie żyła w dwóch miejscach i nie rozjechała się z bazą.
   */
  dniWaznosci?: number;
};

export type MailZaproszenia = {
  temat: string;
  tekst: string;
  html: string;
};

const ESCAPE_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Nazwisko zawodnika i nazwa drużyny pochodzą z bazy, ale wpisał je trener —
 * w treści HTML każdy znak specjalny musi zostać zamieniony, inaczej apostrof
 * w nazwisku rozsypuje znaczniki (albo, przy `<`, wstrzykuje własny).
 */
function escapeHtml(wartosc: string): string {
  return wartosc.replace(/[&<>"']/g, (znak) => ESCAPE_HTML[znak] ?? znak);
}

/**
 * Temat widoczny w skrzynce. Nazwisko zawodnika jest najważniejsze: rodzic
 * z kilkorgiem dzieci w różnych drużynach od razu wie, którego dotyczy mail.
 */
export function tematMailaZaproszenia(zawodnik?: string | null): string {
  const kto = (zawodnik ?? '').trim();
  return kto ? `Zaproszenie do Talent — ${kto}` : 'Zaproszenie do Talent';
}

/**
 * Cała treść maila: temat, wersja tekstowa i HTML.
 *
 * Wersję tekstową składa ten sam blok co wiadomość na WhatsApp
 * (`trescWiadomosciDlaRodzica`), tylko z własnym pierwszym zdaniem — mail zna
 * drużynę, więc nie zaczyna od ogólników. Dzięki temu kroki instalacji,
 * ostrzeżenie o okienku w aplikacji i adres `/instalacja` mają jedno źródło.
 */
export function mailZaproszenia(dane: DaneMailaZaproszenia): MailZaproszenia {
  const zawodnik = (dane.zawodnik ?? '').trim() || null;
  const druzyna = (dane.druzyna ?? '').trim() || null;
  const dni = Math.trunc(dane.dniWaznosci ?? 0);

  const blok = trescWiadomosciDlaRodzica({
    linkInstalacji: dane.linkInstalacji,
    linkZaproszenia: dane.linkZaproszenia,
    zawodnik,
    wstep: `Cześć! Zaproszenie do Talent${druzyna ? ` — drużyna ${druzyna}` : ''}. `
      + 'Talent to aplikacja drużyny — obecność na trening zgłaszasz w kilka sekund.',
  });

  const dopiski = [
    blok,
    `Zaproszenie jest przypisane do tego adresu (${dane.email}). Załóż konto albo `
      + 'zaloguj się właśnie na niego — z innego adresu link nie zostanie przyjęty.',
  ];

  if (dni > 0) {
    dopiski.push(`Link jest ważny ${dni} dni; kolejne zaproszenie unieważnia poprzednie.`);
  }

  const tekst = dopiski.join('\n\n');
  const podtytul = [zawodnik, druzyna].filter((czesci): czesci is string => Boolean(czesci)).join(' · ');

  const html = [
    '<div style="margin:0;padding:24px;background:#f5f7f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111">',
    '<div style="max-width:560px;margin:0 auto">',
    '<p style="margin:0 0 4px;font-size:18px;font-weight:700">Zaproszenie do Talent</p>',
    podtytul
      ? `<p style="margin:0 0 20px;font-size:13px;color:#555">${escapeHtml(podtytul)}</p>`
      : '<p style="margin:0 0 20px"></p>',
    `<p style="margin:0 0 20px"><a href="${escapeHtml(dane.linkZaproszenia)}" `
      + 'style="display:inline-block;background:#22c55e;color:#062b12;font-weight:700;'
      + 'padding:12px 18px;border-radius:12px;text-decoration:none">Otwórz zaproszenie</a></p>',
    `<div style="white-space:pre-wrap;font-size:14px;line-height:1.65">${escapeHtml(tekst)}</div>`,
    '</div>',
    '</div>',
  ].join('');

  return { temat: tematMailaZaproszenia(zawodnik), tekst, html };
}
