/**
 * WhatsApp „jedno kliknięcie”: z numeru rodzica robimy link `wa.me`
 * z gotową treścią, więc trener nie kopiuje już nic do schowka.
 *
 * Granica możliwości jest tu twarda i warto ją rozumieć:
 * `https://wa.me/<numer>?text=…` **otwiera** WhatsApp (aplikację albo
 * web.whatsapp.com) z wypełnionym polem wiadomości. Wysyłkę zatwierdza
 * człowiek. Prawdziwe wysyłanie bez kliknięcia wymaga WhatsApp Cloud API
 * (konto Meta Business, zweryfikowany numer, zatwierdzony szablon wiadomości,
 * zgoda odbiorcy i płatność za rozmowy) — czyli osobnej infrastruktury, nie
 * kolejnego linku. Dlatego tutaj nie ma żadnego klucza API.
 *
 * Numery bierzemy z tego, co aplikacja już ma: `zawodnicy.kontakt_rodzica`
 * (pole „Kontakt do rodzica”, `type="tel"`). `zawodnik_opiekunowie` nie
 * przechowuje telefonu — jest wyłącznie parą „konto ↔ dziecko” — a tabela
 * `zawodnik_consents` pochodzi ze Sprintu 1 i nie ma jej w migracjach
 * (bramka `check:rpc` nie pozwala po nią sięgać), więc świadomie nie jest
 * używana jako zapas.
 *
 * Funkcje są czyste (żadnego `window`), więc testują się w Node.
 */

import { trescWiadomosciDlaRodzica, type PlatformaInstalacji } from './instalacja';

/** Polski kierunkowy dopisywany do 9-cyfrowego numeru krajowego. */
export const KIERUNKOWY_PL = '48';

/** E.164: minimalna sensowna długość i maksimum standardu. */
const MIN_CYFR = 9;
const MAX_CYFR = 15;

/**
 * Numer w dowolnym zapisie („+48 600 100 200”, „600-100-200”,
 * „0600100200”, „0048…”) → same cyfry z kierunkowym kraju.
 *
 * Zwraca `null`, gdy z danych nie da się złożyć numeru w formacie
 * międzynarodowym — lepiej nie pokazać przycisku, niż wysłać wiadomość
 * w próżnię pod numer bez kierunkowego.
 */
export function normalizujNumer(tekst: string | null | undefined): string | null {
  if (!tekst) return null;

  const cyfry = tekst.replace(/\D/g, '');
  if (!cyfry) return null;

  // „0048600100200” → „48600100200” (międzynarodowy prefiks 00)
  let numer = cyfry.startsWith('00') ? cyfry.slice(2) : cyfry;
  // „0600100200” → „600100200” (krajowy zapis z zerem wiodącym)
  if (numer.startsWith('0')) numer = numer.slice(1);

  // 9 cyfr = numer krajowy bez kierunkowego (np. „600 100 200”)
  if (numer.length === 9) numer = KIERUNKOWY_PL + numer;

  if (numer.length < MIN_CYFR || numer.length > MAX_CYFR) return null;
  return numer;
}

/**
 * Numer do pokazania trenerowi („+48 600 100 200”), żeby przed wysłaniem
 * zobaczył, do kogo trafi wiadomość. Nieznany format zostaje z `+`.
 */
export function formatujNumer(numer: string | null | undefined): string | null {
  if (!numer) return null;
  if (numer.startsWith(KIERUNKOWY_PL) && numer.length === 11) {
    const reszta = numer.slice(KIERUNKOWY_PL.length);
    return `+${KIERUNKOWY_PL} ${reszta.slice(0, 3)} ${reszta.slice(3, 6)} ${reszta.slice(6)}`;
  }
  return `+${numer}`;
}

/**
 * Link otwierający WhatsApp z gotową wiadomością. `null`, gdy nie ma
 * poprawnego numeru albo treści — wtedy UI pokazuje sam przycisk
 * kopiowania.
 *
 * WhatsApp przyjmuje tekst w query stringu, więc treść musi być
 * zakodowana (`encodeURIComponent`): bez tego nowe linie i polskie znaki
 * gubią się jeszcze przed otwarciem aplikacji.
 */
export function linkWhatsApp(
  numer: string | null | undefined,
  tresc: string,
): string | null {
  const znormalizowany = normalizujNumer(numer);
  if (!znormalizowany) return null;

  const tekst = tresc.trim();
  if (!tekst) return null;

  return `https://wa.me/${znormalizowany}?text=${encodeURIComponent(tekst)}`;
}

/**
 * Pierwszy numer, z którego da się złożyć link. Kolejność źródeł ustala
 * wywołujący: najpierw to, co trener wpisał w karcie zawodnika, potem
 * telefon z zapisanej zgody RODO.
 */
export function numerRodzica(
  ...zrodla: (string | null | undefined)[]
): string | null {
  for (const zrodlo of zrodla) {
    const numer = normalizujNumer(zrodlo);
    if (numer) return numer;
  }
  return null;
}

/**
 * Co trener zobaczy po kliknięciu — i czego się spodziewać. `wa.me` zachowuje
 * się inaczej zależnie od urządzenia: na telefonie otwiera aplikację z gotowym
 * tekstem, na komputerze prowadzi do WhatsApp Web, które bez połączonego
 * telefonu pokaże ekran z kodem QR (i wtedy żadna wiadomość się nie przygotuje).
 * `null` (przed hydratacją) dostaje opis neutralny, prawdziwy w obu przypadkach.
 */
export function podpowiedzWhatsApp(platforma: PlatformaInstalacji | null): string {
  if (platforma === 'desktop') {
    return 'Na komputerze otworzy się WhatsApp Web i poprosi o zalogowanie. Jeśli masz WhatsApp tylko na telefonie — otwórz Talent na telefonie i wyślij stamtąd albo skopiuj wiadomość i wklej ją w aplikacji.';
  }
  return 'Otworzy się WhatsApp z gotową wiadomością — wystarczy nacisnąć „Wyślij”.';
}

/**
 * Gotowy link „wyślij rodzicowi” — treść powstaje w `lib/instalacja.ts`,
 * więc wiadomość z WhatsAppa i ta kopiowana ze schowka są zawsze takie same.
 */
export function linkWhatsAppDlaRodzica({
  numer,
  linkInstalacji,
  linkZaproszenia,
  zawodnik,
}: {
  numer: string | null | undefined;
  linkInstalacji: string;
  linkZaproszenia?: string | null;
  zawodnik?: string | null;
}): string | null {
  return linkWhatsApp(
    numer,
    trescWiadomosciDlaRodzica({ linkInstalacji, linkZaproszenia, zawodnik }),
  );
}

/**
 * Link „udostępnij komukolwiek” — `wa.me` BEZ numeru otwiera listę czatów
 * (na telefonie aplikację, na komputerze WhatsApp Web) z wypełnioną treścią.
 * Używany przez eksport planu tygodnia: trener wkleja plan na grupę rodziców,
 * więc nie zna jednego numeru (a grupy nie da się zaadresować numerem).
 *
 * Tak jak `linkWhatsApp` — nic nie wysyła samo, tylko przygotowuje wiadomość.
 */
export function linkWhatsAppUdostepnij(tresc: string): string | null {
  const tekst = tresc.trim();
  if (!tekst) return null;
  return `https://wa.me/?text=${encodeURIComponent(tekst)}`;
}
