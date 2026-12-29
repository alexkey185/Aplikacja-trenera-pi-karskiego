/**
 * Dokąd prowadzi splash `/start`.
 *
 * `/start` jest statycznym fallbackiem startu PWA (stare ikony, linki, cache
 * Service Workera). Domyślnie przechodzi na Pulpit trenera, ale rodzic po
 * wejściu na `/dashboard` i tak dostaje `307` na `/rodzic` — dwa pełne
 * przejścia zamiast jednego. Zapisujemy więc nieczułą wskazówkę ostatniego
 * panelu w ciasteczku `talent_last_panel` i splash czyta ją w przeglądarce.
 *
 * To WYŁĄCZNIE podpowiedź dla przekierowania: uprawnienia nadal egzekwuje
 * serwer i RLS. Gdy sesja wygaśnie albo konto nie jest rodzicem, `/rodzic`
 * (albo `/dashboard`) i tak odbije na logowanie bądź właściwy panel.
 */

/** Ciasteczko z ostatnim panelem — `SameSite=Lax`, `Path=/`, bez `HttpOnly`. */
export const NAZWA_CIASTECZKA_PANELU = 'talent_last_panel';

/** Domyślny cel startu (trener, konto bez historii). */
export const CEL_STARTU_DOMYSLNY = '/dashboard';

/** Panel rodzica — jedyny alternatywny cel startu. */
export const CEL_STARTU_RODZIC = '/rodzic';

export type CelStartu = typeof CEL_STARTU_DOMYSLNY | typeof CEL_STARTU_RODZIC;

/**
 * Cel przejścia ze `/start` na podstawie wartości ciasteczka.
 * Nieznana, pusta albo brakująca wartość → Pulpit (bezpieczny domyślny).
 */
export function wybierzCelStartu(wartoscCiasteczka: string | null | undefined): CelStartu {
  return wartoscCiasteczka === CEL_STARTU_RODZIC ? CEL_STARTU_RODZIC : CEL_STARTU_DOMYSLNY;
}

/**
 * Wartość ciasteczka dla danego panelu (do zapisu po stronie klienta).
 * Cokolwiek poza `/rodzic` jest Pulpitem.
 */
export function wartoscCiasteczkaPanelu(sciezka: string | null | undefined): CelStartu {
  if (!sciezka) return CEL_STARTU_DOMYSLNY;
  return sciezka === CEL_STARTU_RODZIC || sciezka.startsWith(`${CEL_STARTU_RODZIC}/`)
    ? CEL_STARTU_RODZIC
    : CEL_STARTU_DOMYSLNY;
}

/**
 * Inline skrypt `/start` — czyta ciasteczko i robi `location.replace` po dwóch
 * klatkach malowania splashu. Bez Reacta: hydratacja kosztowałaby ~330 ms na LTE.
 */
export const SKRYPT_PRZEKIEROWANIA_STARTU = `(function(){function cel(){var m=document.cookie.match(/(?:^|;\\s*)${NAZWA_CIASTECZKA_PANELU}=([^;]+)/);return m&&decodeURIComponent(m[1])==='${CEL_STARTU_RODZIC}'?'${CEL_STARTU_RODZIC}':'${CEL_STARTU_DOMYSLNY}';}function idz(){if(location.pathname!==('/start'))return;location.replace(cel());}function start(){requestAnimationFrame(function(){requestAnimationFrame(idz);});}if(document.readyState==='complete'){start();}else{document.addEventListener('DOMContentLoaded',start,{once:true});}})();`;
