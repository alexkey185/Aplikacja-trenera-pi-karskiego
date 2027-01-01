// ═══════════════════════════════════════════════════════════════
// Treści powiadomień (push + e-mail + panel).
//
// Plik jest czysto funkcyjny i NIE importuje niczego z serwera —
// dzięki temu te same napisy trafiają do powiadomień i do testów,
// a formatowanie da się sprawdzić bez bazy.
//
// Decyzje trenera zniknęły razem z akceptacją zgłoszeń — trener dostaje
// push o każdej zmianie deklaracji rodzica: nieobecności **i obecności**.
// ═══════════════════════════════════════════════════════════════
import { etykietaLicznika } from './deklaracje';
import { formatTypWydarzenia } from './dashboard-prezentacja';

export type TrescPowiadomienia = { title: string; body: string };

/** `2026-12-12` → `12.12.2026` (bez parsowania daty, żeby nie łapać stref). */
export function formatDzien(iso: string): string {
  const [rok, miesiac, dzien] = iso.split('-');
  if (!rok || !miesiac || !dzien) return iso;
  return `${dzien}.${miesiac}.${rok}`;
}

/** Jednodniowe → `12.12.2026`, zakres → `12.12.2026 – 15.12.2026`. */
export function opisZakresu(od: string, doDnia?: string): string {
  const poczatek = formatDzien(od);
  if (!doDnia || doDnia === od) return poczatek;
  return `${poczatek} – ${formatDzien(doDnia)}`;
}

export type NowaNieobecnoscWejscie = {
  zawodnik: string;
  powod: string;
  dataOd: string;
  dataDo: string;
};

/**
 * Treść pusha o zgłoszonej nieobecności.
 *
 * Imię i nazwisko stoi na POCZĄTKU treści, a nie w tytule: system obcina
 * długie tytuły („Zgłoszona nieobecność: Jan Nowak” kończyło się na
 * „Jan Now…”, czyli bez nazwiska), a treść zawija się do kilku linii
 * i mieści całe nazwisko. Tytuł jest krótką etykietą, więc nie konkuruje
 * z nazwą aplikacji, którą system dopisuje do powiadomienia sam.
 */
export function trescNowejNieobecnosci({
  zawodnik,
  powod,
  dataOd,
  dataDo,
}: NowaNieobecnoscWejscie): TrescPowiadomienia {
  return {
    title: 'Nieobecność zgłoszona',
    body: `${zawodnik} · ${opisZakresu(dataOd, dataDo)} · ${powod}. Kliknij, aby uzupełnić obecność.`,
  };
}

/**
 * Cel kliknięcia w powiadomienie: lista obecności **tego** wydarzenia.
 * Trener odhacza nieobecnego od razu, bez szukania treningu w kalendarzu.
 * Ścieżka musi istnieć (`app/(app)/kalendarz/[id]/obecnosc`) — pilnuje tego test.
 */
export function urlObecnosci(treningId: number | string): string {
  return `/kalendarz/${treningId}/obecnosc`;
}

/**
 * Cel kliknięcia w **testowe** powiadomienie (`wyslijPowiadomienieTestowe()`).
 *
 * Rodzic bez kadry nie ma pulpitu trenera — `/` przekierowuje go do `/rodzic`,
 * więc powiadomienie prowadzi od razu tam, gdzie ma swój panel. Kadra
 * i konto bez drużyny zostają przy `/` (pulpit trenera / ekran pierwszej
 * drużyny). Decyzję „kto jest rodzicem bez kadry” podejmuje `isParentOnly()`
 * w `lib/druzyny.ts`, a tu jest sama reguła ścieżki — testowalna bez bazy.
 */
export function urlTestowegoPusha(czyRodzicBezKadry: boolean): string {
  return czyRodzicBezKadry ? '/rodzic' : '/';
}

/**
 * Tag powiadomienia systemowego: komunikat z tym samym tagiem **zastępuje**
 * poprzedni (tak działa `showNotification`). Jeden wspólny tag sprawiał, że
 * przy dwóch zgłoszeniach trener widział wyłącznie ostatnie — dlatego tag
 * zawiera zawodnika i dzień: zgłoszenia dwójki dzieci nie zjadają się
 * nawzajem, a korekta zgłoszenia tego samego dziecka zastępuje poprzedni alert.
 */
export function tagNieobecnosci(zawodnikId: number | string, dataOd: string): string {
  return `nieobecnosc-${zawodnikId}-${dataOd}`;
}

export type ZgloszenieObecnosciWejscie = {
  zawodnik: string;
  dataOd: string;
  dataDo?: string;
  /**
   * Stan zgłoszeń wydarzenia po zapisaniu deklaracji, która wywołała push.
   * `undefined` = nie udało się policzyć (odczyt jest best effort) — wtedy
   * treść leci bez licznika, bo zmyślona liczba jest gorsza niż jej brak.
   */
  obecni?: number;
  nieobecni?: number;
};

/**
 * Treść pusha o zadeklarowanej obecności.
 *
 * Sama obecność jest dla kadry informacją, nie alarmem, więc powiadomienie
 * mówi przede wszystkim **ilu zawodników już odpowiedziało** — trener jednym
 * spojrzeniem wie, czy warto otwierać listę obecności. Bez licznika treść
 * byłaby serią identycznych alertów („Ala zgłosiła obecność” × 15).
 *
 * Pełne imię i nazwisko otwiera treść (nie tytuł), tak samo jak przy
 * nieobecności: tytuł bywa obcinany przez system, a nazwisko musi zostać
 * widoczne.
 */
export function trescZgloszonejObecnosci({
  zawodnik,
  dataOd,
  dataDo,
  obecni,
  nieobecni,
}: ZgloszenieObecnosciWejscie): TrescPowiadomienia {
  const czesci: string[] = [];
  if (typeof obecni === 'number') czesci.push(etykietaLicznika('obecny', obecni));
  // Zero nieobecnych to brak informacji, a nie „0 nieobecnych” w powiadomieniu.
  if (typeof nieobecni === 'number' && nieobecni > 0) {
    czesci.push(etykietaLicznika('nieobecny', nieobecni));
  }

  const stan = czesci.length > 0 ? ` · ${czesci.join(', ')}` : '';
  return {
    title: 'Obecność zgłoszona',
    body: `${zawodnik} · ${opisZakresu(dataOd, dataDo)}${stan}. Kliknij, aby zobaczyć listę.`,
  };
}

/**
 * Tag pusha o zadeklarowanej obecności: **jedno powiadomienie na wydarzenie**.
 *
 * Obecność zgłasza prawie cała drużyna, więc alert „per zawodnik” (jak przy
 * nieobecności) zamieniłby pasek powiadomień trenera w kilkanaście wpisów
 * przed każdym treningiem. Wspólny tag sprawia, że kolejne zgłoszenie
 * ZASTĘPUJE poprzednie, a treść niesie aktualny licznik.
 *
 * Nieobecność zostaje przy tagu per zawodnik i dzień — tam pojedyncze
 * zgłoszenie jest informacją wartą własnego alertu.
 */
export function tagObecnosci(treningId: number | string): string {
  return `obecnosc-${treningId}`;
}

// ═══════════════════════════════════════════════════════════════
// Antyspam: kiedy naprawdę wysyłać push o zgłoszeniu
// ═══════════════════════════════════════════════════════════════

/**
 * Najkrótszy odstęp między dwoma pushami o **potwierdzonej obecności**.
 *
 * Obecność zgłasza prawie cała drużyna, więc seria kliknięć „obecny →
 * nieobecny → obecny” w kilka sekund nie może zamienić telefonu kadry
 * w strumień alertów. Dwie minuty wystarczą, żeby uciąć przypadkowe
 * kilknięcia i nerwowe poprawianie.
 *
 * Nieobecności okno **nie dotyczy** — patrz `czyPowiadomicKadre()`.
 */
export const OKNO_DEDUPLIKACJI_MS = 2 * 60 * 1000;

export type StanDeklaracjiDoPusha = {
  /** Status właśnie zapisany przez akcję. */
  nowyStatus: string;
  /** Status wiersza przed zapisem; `null`/brak = deklaracji wcześniej nie było. */
  poprzedniStatus?: string | null;
  /** `updated_at` wiersza przed zapisem (ISO). */
  poprzedniaZmiana?: string | null;
  /** Wstrzykiwany zegar — testy nie muszą czekać dwóch minut. */
  teraz?: number;
  oknoMs?: number;
};

/**
 * Czy wysłać push o zgłoszeniu do kadry.
 *
 * Push idzie przy **każdej zmianie** deklaracji: pierwsza odpowiedź (obecność
 * albo nieobecność), powrót z drugiego stanu. Powtórzenie tego samego statusu
 * (korekta powodu nieobecności) nie powiadamia ponownie, bo kadra już wie.
 *
 * Deklaracja obecności też powiadamia: trener chce wiedzieć, kto potwierdził
 * przyjście, bez otwierania listy obecności. Żeby nie zamienić tego w serię
 * alertów, push o obecności ma tag **na wydarzenie** (`tagObecnosci`) i niesie
 * licznik zgłoszeń — kolejne potwierdzenia zastępują poprzedni alert. Dlatego
 * właśnie obecność jest wyciszana w oknie `OKNO_DEDUPLIKACJI_MS`.
 *
 * Nieobecność okna nie słucha. Alert o nieobecności ma tag per zawodnik i dzień
 * (`tagNieobecnosci`), więc korekta i tak zastępuje poprzedni komunikat —
 * a wyciszenie gubiło informację operacyjną: rodzic, który w kilka sekund
 * poprawił „obecny” na „nieobecny”, zostawiał kadrę z alertem o obecności
 * i ciszą o tym, że dziecka nie będzie.
 */
export function czyPowiadomicKadre({
  nowyStatus,
  poprzedniStatus,
  poprzedniaZmiana,
  teraz,
  oknoMs = OKNO_DEDUPLIKACJI_MS,
}: StanDeklaracjiDoPusha): boolean {
  if (nowyStatus !== 'obecny' && nowyStatus !== 'nieobecny') return false;
  if (poprzedniStatus === nowyStatus) return false;

  // Nieobecność to decyzja operacyjna, nie szum — dociera zawsze, także
  // w sekundę po potwierdzeniu obecności.
  if (nowyStatus === 'nieobecny') return true;

  // Dalej tylko obecność: okno chroni przed serią potwierdzeń.
  if (!poprzedniaZmiana) return true;

  const czasZmiany = Date.parse(poprzedniaZmiana);
  // Nieczytelny `updated_at` nie może wyciszyć prawdziwego zgłoszenia.
  if (Number.isNaN(czasZmiany)) return true;

  return (teraz ?? Date.now()) - czasZmiany >= oknoMs;
}

// ═══════════════════════════════════════════════════════════════
// Sprint B — komunikacja trener → rodzic
//
// Od etapu 2 push idzie także w drugą stronę: od trenera do rodziców
// (odwołane zajęcia, istotna zmiana planu, przypomnienie dzień przed).
// Treści trzymamy tutaj — tak samo jak te dla kadry — żeby etykieta typu
// wydarzenia (`formatTypWydarzenia`) nigdy nie wyciekła surowa
// (`trening_motoryczny` czytałoby się jak kod, nie jak polskie zdanie).
// ═══════════════════════════════════════════════════════════════

/**
 * Dokąd prowadzi kliknięcie powiadomienia dla rodzica.
 *
 * `/rodzic` to panel rodzica z listą najbliższych wydarzeń i przyciskami
 * deklaracji — jedno miejsce, w którym da się cokolwiek zrobić po przeczytaniu
 * alertu. Kalendarz (`/rodzic/kalendarz`) służy do przeglądania, nie do
 * potwierdzenia obecności, więc nie jest celem domyślnym.
 */
export const URL_PANELU_RODZICA = '/rodzic';

/** `17:30:00` → `17:30` (baza trzyma sekundy, rodzic ich nie potrzebuje). */
function godzinaKrotka(godzina: string): string {
  return godzina.slice(0, 5);
}

export type OdwolanieWejscie = {
  typ: string;
  data: string;
  godzina: string;
  /** Powód podany przez trenera; brak = zdanie bez powodu, nie „Powód: null”. */
  powod?: string | null;
};

/** Treść pusha o odwołanych zajęciach. */
export function trescOdwolania({
  typ,
  data,
  godzina,
  powod,
}: OdwolanieWejscie): TrescPowiadomienia {
  const pow = powod?.trim();
  return {
    title: 'Zajęcia odwołane',
    body:
      `${formatTypWydarzenia(typ)} ${formatDzien(data)} o ${godzinaKrotka(godzina)} został odwołany.` +
      `${pow ? ` Powód: ${pow}.` : ''} Sprawdź kalendarz.`,
  };
}

/** Jeden alert na wydarzenie — kolejne odwołanie/przywrócenie zastępuje poprzedni. */
export function tagOdwolania(treningId: number | string): string {
  return `odwolanie-${treningId}`;
}

/**
 * Treść pusha, gdy trener przywraca odwołane zajęcia.
 *
 * Ten sam tag co odwołanie (`tagOdwolania`), więc nowy alert **zastępuje**
 * w pasku powiadomień rodzica stary „Zajęcia odwołane”. Bez tego telefon
 * trzymałby nieprawdziwą informację do końca TTL (12 h), a rodzic, który
 * odpuścił trening, nie dowiedziałby się, że jednak się odbywa.
 */
export function trescPrzywrocenia({
  typ,
  data,
  godzina,
}: Omit<OdwolanieWejscie, 'powod'>): TrescPowiadomienia {
  return {
    title: 'Zajęcia przywrócone',
    body: `${formatTypWydarzenia(typ)} ${formatDzien(data)} o ${godzinaKrotka(godzina)} odbędzie się zgodnie z planem.`,
  };
}

export type ZmianaPlanuWejscie = {
  typ: string;
  data: string;
  godzina: string;
  miejsce?: string | null;
};

/** Treść pusha o istotnej zmianie jednego wydarzenia (data, godzina, miejsce). */
export function trescZmianyPlanu({
  typ,
  data,
  godzina,
  miejsce,
}: ZmianaPlanuWejscie): TrescPowiadomienia {
  const plac = miejsce?.trim();
  return {
    title: 'Zmiana w planie',
    body:
      `${formatTypWydarzenia(typ)} ${formatDzien(data)} o ${godzinaKrotka(godzina)}` +
      `${plac ? ` (${plac})` : ''} — sprawdź szczegóły w kalendarzu.`,
  };
}

export function tagZmianyPlanu(treningId: number | string): string {
  return `zmiana-${treningId}`;
}

export type InformacjaWejscie = {
  typ: string;
  data: string;
  godzina: string;
  /** Treść dopisku do wydarzenia („Zajęcia na hali (halówki)…”, „Zbiórka 15 min wcześniej.”). */
  informacja: string;
};

/**
 * Treść pusha, gdy trener jednym kliknięciem dopisał informację do wydarzenia
 * (presety „1-klik na boisku”: hala, zbiórka wcześniej). Ten sam tag co zmiana
 * planu (`tagZmianyPlanu`), więc kolejne dopiski zastępują jeden alert.
 */
export function trescInformacjiDlaRodzicow({
  typ,
  data,
  godzina,
  informacja,
}: InformacjaWejscie): TrescPowiadomienia {
  return {
    title: 'Informacja od trenera',
    body: `${formatTypWydarzenia(typ)} ${formatDzien(data)} o ${godzinaKrotka(godzina)}: ${informacja.trim()} Sprawdź kalendarz.`,
  };
}

export type ZmianaSeriiWejscie = {
  typ: string;
  godzina: string;
  miejsce?: string | null;
};

/**
 * Treść pusha o zmianie całej serii (`cykl_id`).
 *
 * Jedno powiadomienie na serię, nie na każdy termin: zmiana godziny cyklu
 * z 17:00 na 18:00 to jedno kliknięcie trenera, a seria bywa dwumiesięczna —
 * dwadzieścia alertów o tej samej zmianie byłoby spamem.
 */
export function trescZmianySerii({
  typ,
  godzina,
  miejsce,
}: ZmianaSeriiWejscie): TrescPowiadomienia {
  const plac = miejsce?.trim();
  return {
    title: 'Zmiana harmonogramu drużyny',
    body:
      `${formatTypWydarzenia(typ)} w stałym terminie — godzina ${godzinaKrotka(godzina)}` +
      `${plac ? `, ${plac}` : ''}. Sprawdź kalendarz.`,
  };
}

export function tagZmianySerii(cyklId: number | string): string {
  return `seria-${cyklId}`;
}

export type PrzypomnienieWejscie = {
  typ: string;
  godzina: string;
  miejsce?: string | null;
  przeciwnik?: string | null;
};

/**
 * Treść przypomnienia dzień przed zajęciami (cron `/api/cron/przypomnienia`).
 *
 * Krótko i z godziną na początku: rodzic czyta to na telefonie rano albo
 * wieczorem i ma jednym spojrzeniem wiedzieć, czy musi coś kliknąć.
 */
export function trescPrzypomnienia({
  typ,
  godzina,
  miejsce,
  przeciwnik,
}: PrzypomnienieWejscie): TrescPowiadomienia {
  const plac = miejsce?.trim();
  const rywal = przeciwnik?.trim();
  const nazwa = `${formatTypWydarzenia(typ)}${rywal ? ` vs ${rywal}` : ''}`;
  return {
    title: 'Jutro zajęcia',
    body: `Jutro o ${godzinaKrotka(godzina)}: ${nazwa}${plac ? ` (${plac})` : ''}. Potwierdź obecność w 1 kliknięciu.`,
  };
}

/** Jeden alert na wydarzenie — ponowne uruchomienie crona nie mnoży wpisów. */
export function tagPrzypomnienia(treningId: number | string): string {
  return `przypomnienie-${treningId}`;
}

export type PlanWydarzenia = {
  data: string;
  godzina: string;
  miejsce?: string | null;
};

/**
 * Czy edycja naprawdę zmieniła plan (data, godzina albo miejsce)?
 *
 * Poprawa literówki w nocie albo zmiana przeciwnika nie może wysyłać pusha
 * do całej drużyny: rodzic dostawałby alert „zmiana w planie” o treści,
 * która go nie dotyczy. Data, godzina i miejsce to jedyne pola, które
 * zmieniają organizację dnia — tylko one uruchamiają powiadomienie.
 *
 * Godzina jest porównywana bez sekund (`17:30` = `17:30:00`), a miejsce po
 * `trim()`: spacja na końcu pola nie jest zmianą planu.
 */
export function czyIstotnaZmianaPlanu(przed: PlanWydarzenia, po: PlanWydarzenia): boolean {
  if (przed.data !== po.data) return true;
  if (godzinaKrotka(przed.godzina) !== godzinaKrotka(po.godzina)) return true;
  return (przed.miejsce ?? '').trim() !== (po.miejsce ?? '').trim();
}

