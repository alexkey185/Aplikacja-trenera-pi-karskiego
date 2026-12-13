// lib/auth/zaproszenie-przeplyw.ts
//
// Czysta logika przejścia przez link zaproszenia do drużyny:
//   • na jaką stronę auth odesłać po wylogowaniu z niewłaściwego konta,
//   • gdzie trafić po udanym przyjęciu zaproszenia,
//   • czy e-mail zalogowanego konta pasuje do adresu z zaproszenia.
//
// Wydzielone z `app/zaproszenia/[token]/actions.ts` i `page.tsx`, bo akcje
// serwerowe dotykają cookies/redirectów — a te reguły muszą dać się przetestować
// bez Nexta. `next` z zaproszeniem nie może zginąć przy przełączaniu
// logowanie ↔ rejestracja, bo po powrocie użytkownik właśnie tam ma przyjąć
// zaproszenie i dostać aktywną drużynę.

/** Token zaproszenia to 32 losowe bajty zapisane jako 64 znaki hex. */
export const WZOR_TOKENA_ZAPROSZENIA = /^[a-f0-9]{64}$/;

const WZOR_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type CelPoZaproszeniu = '/dashboard' | '/rodzic';

/**
 * Rola członkostwa po przyjęciu zaproszenia decyduje o miejscu docelowym.
 * `admin` (kierownik) i `trener` mają od razu zobaczyć pulpit zaproszonej
 * drużyny; `rodzic` idzie do swojego panelu.
 */
export function celPoPrzyjeciuZaproszenia(
  rola: string | null | undefined,
): CelPoZaproszeniu {
  return rola === 'rodzic' ? '/rodzic' : '/dashboard';
}

/**
 * Adres logowania/rejestracji z pełnym kontekstem zaproszenia.
 *
 * `next` jest **zawsze** ścieżką `/zaproszenia/<token>`, więc po logowaniu
 * (hasłem albo Google) użytkownik wraca prosto do akceptacji. `email`
 * trafia tylko wtedy, gdy zaproszenie ma poprawny adres — przy zaproszeniu
 * „na numer” nie ma czego podpowiadać w formularzu. Token spoza wzoru
 * zwraca `null`, żeby akcja nie zbudowała linku na śmieci.
 */
export function zbudujAuthUrlZaproszenia({
  token,
  destination,
  rola = null,
  email = null,
}: {
  token: string;
  destination: 'login' | 'signup';
  rola?: 'rodzic' | null;
  email?: string | null;
}): string | null {
  if (!WZOR_TOKENA_ZAPROSZENIA.test(token)) return null;

  const params = new URLSearchParams();
  params.set('next', `/zaproszenia/${token}`);
  if (rola === 'rodzic') params.set('rola', 'rodzic');

  const poprawnyEmail =
    typeof email === 'string' && WZOR_EMAIL.test(email.trim())
      ? email.trim().toLowerCase()
      : null;
  if (poprawnyEmail) params.set('email', poprawnyEmail);

  const authPath = destination === 'login' ? '/auth/login' : '/auth/sign-up';
  return `${authPath}?${params.toString()}`;
}

/**
 * Czy zalogowane konto może przyjąć zaproszenie?
 *
 * Zaproszenie z e-mailem wymaga konta o tym samym adresie (bez względu na
 * wielkość liter). Zaproszenie „na numer” nie ma adresu — autoryzuje sam
 * token, więc wystarczy być zalogowanym. Ta sama reguła jest w RPC
 * `accept_team_invite`; tutaj tylko decyduje, czy pokazać formularz, czy
 * ekran „to inne konto”.
 */
export function emailZaproszeniaPasuje({
  emailZaproszenia,
  emailKonta,
  zalogowany,
}: {
  emailZaproszenia: string | null | undefined;
  emailKonta: string | null | undefined;
  zalogowany: boolean;
}): boolean {
  if (!emailZaproszenia) return zalogowany;
  return Boolean(
    emailKonta &&
      emailKonta.trim().toLowerCase() === emailZaproszenia.trim().toLowerCase(),
  );
}
