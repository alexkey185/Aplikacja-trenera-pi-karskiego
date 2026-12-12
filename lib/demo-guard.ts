/**
 * Wspólne rozpoznanie konta demo (S2).
 *
 * Konto demo jest jedno dla wszystkich odwiedzających — logowanie tworzy sesję
 * na tym samym `user_id`. Cokolwiek zapisze taki użytkownik, widzą następni:
 * zaproszenie wysłane z demo trafi do skrzynki obcej osoby, a podmienione logo
 * drużyny zobaczy każdy, kto wejdzie na `/demo`.
 *
 * Wcześniej ten sam warunek (`app_metadata.is_demo` albo e-mail z
 * `DEMO_ACCOUNT_EMAIL`) był kopiowany w kilku miejscach i rozjeżdżał się:
 * jedno porównywało e-mail bez `toLowerCase()`, inne w ogóle nie czytało
 * metadanych. Teraz jest jedna definicja, a akcje pytają tylko o nią.
 *
 * E-mail jest fallbackiem, bo konto demo założone ręcznie w Supabase może nie
 * mieć `is_demo` w metadanych — wtedy rozpoznaje je po adresie.
 */
export type KontoDoRozpoznania = {
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
};

/** Adres konta demo — jedno miejsce, z którego czyta cała aplikacja. */
export function emailKontaDemo(): string {
  // Pusty `DEMO_ACCOUNT_EMAIL` w `.env` (np. `DEMO_ACCOUNT_EMAIL=`) nie może
  // wyłączyć rozpoznawania demo — pusty ciąg znaczy tyle, co brak zmiennej.
  const zEnv = process.env.DEMO_ACCOUNT_EMAIL?.trim().toLowerCase();
  return zEnv ? zEnv : 'demo@example.com';
}

export function czyKontoDemo(konto: KontoDoRozpoznania | null | undefined): boolean {
  if (!konto) return false;
  if (konto.app_metadata?.is_demo === true) return true;

  const email = (konto.email ?? '').trim().toLowerCase();
  return email.length > 0 && email === emailKontaDemo();
}

/** Komunikat dla akcji, które wysyłają coś na zewnątrz (zaproszenia). */
export const KOMUNIKAT_DEMO_ZAPROSZENIE =
  'Konto demo jest wspólne — zaproszenia wysyłaj z własnego konta.';

/** Komunikat dla akcji, które trwale zmieniają dane wspólnego konta. */
export const KOMUNIKAT_DEMO_ZMIANA =
  'Konto demo jest wspólne — te zmiany nie są w nim zapisywane. Załóż własne konto, żeby korzystać z aplikacji.';
