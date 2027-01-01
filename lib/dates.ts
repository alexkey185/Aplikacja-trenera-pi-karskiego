// lib/dates.ts
import { formatujPrzedzialGodzin } from '@/lib/przedzial-godzin';

export const TIMEZONE = 'Europe/Warsaw' as const;

const DZIS_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIMEZONE,
});

const EVENT_TIME_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export function isEventStartPassed(date: string, time: string, now = new Date()): boolean {
  const startTime = time.slice(0, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime)) {
    throw new Error('Nieprawidłowa data lub godzina wydarzenia.');
  }

  const parts = EVENT_TIME_FORMATTER.formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  const currentDateTime = `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;

  return currentDateTime >= `${date}T${startTime}`;
}

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getDzisISO(): string {
  return DZIS_FORMATTER.format(new Date());
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDisplay(iso: string): string {
  if (!iso) return '';
  const d = parseISO(iso);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function formatShort(iso: string): string {
  const d = parseISO(iso);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
}

export function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Ile dni z każdej strony środka ma okno pulpitu desktopowego. */
export const PROMIEN_OKNA_DNI = 3;

/**
 * Siedmiodniowe okno wyśrodkowane na podanym dniu: `[dzień - 3, …, dzień, …, dzień + 3]`.
 *
 * Pulpit desktopowy pokazywał tydzień poniedziałek–niedziela, więc w środę
 * „DZIŚ” stało na trzecim kafelku, w niedzielę na ostatnim, a w poniedziałek
 * na pierwszym — wzrok musiał za każdym razem szukać dzisiejszej daty.
 * Wyśrodkowane okno trzyma dzisiejszy dzień zawsze na środku, a dni, które
 * minęły, zostają po lewej jako kontekst (przygaszone w `SiatkaTygodnia`).
 *
 * Zwraca dokładnie 7 dat ISO posortowanych rosnąco. Liczymy na `Date`
 * lokalnym (`parseISO`/`addDays`/`toISO`), tak jak reszta pliku — zmiana
 * czasu letniego/zimowego nie gubi dnia, bo przesuwamy datę, nie milisekundy.
 */
export function oknoSiedmiuDni(dzienISO: string): string[] {
  const srodek = parseISO(dzienISO);
  const dlugosc = PROMIEN_OKNA_DNI * 2 + 1;
  return Array.from({ length: dlugosc }, (_, indeks) =>
    toISO(addDays(srodek, indeks - PROMIEN_OKNA_DNI)),
  );
}

export function daysInMonth(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate();
}

export function firstWeekdayMon(y: number, m: number): number {
  const d = new Date(y, m, 1).getDay();
  return d === 0 ? 6 : d - 1;
}

export function buildISO(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

export function isValidISO(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (y < 1900 || y > 2100) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

export const MONTHS_PL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
] as const;

export const MONTHS_PL_GENITIVE = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
] as const;

export const DAYS_SHORT = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'] as const;

export const DAYS_LONG = [
  'Niedziela', 'Poniedziałek', 'Wtorek', 'Środa',
  'Czwartek', 'Piątek', 'Sobota',
] as const;

export function formatPelnePL(iso: string): string {
  return parseISO(iso).toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

// ── NOWE FUNKCJE (współdzielone dla serwera i klienta) ──

export function formatMiesiac(iso: string): string {
  const [rr, mm] = iso.split('-').map(Number);
  const nazwa = new Date(rr, mm - 1, 1).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
  return nazwa.charAt(0).toUpperCase() + nazwa.slice(1);
}

export function formatDataKrotka(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('pl-PL', { day: '2-digit', month: 'long' });
}

/**
 * „Wtorek, 8 grudnia” — dzień tygodnia z wielkiej litery, miesiąc z małej.
 *
 * Po polsku nazwy miesięcy piszemy małą literą, więc nie da się tego zrobić
 * klasą CSS `capitalize`: podnosiła ona każde słowo i z „wtorek, 8 grudnia”
 * robiła „Wtorek, 8 Grudnia”. Nazwy bierzemy z tablic w tym pliku, a nie
 * z `toLocaleDateString`, żeby wynik nie zależał od wersji ICU w Node.
 */
export function formatDzienMiesiacPL(iso: string): string {
  const d = parseISO(iso);
  return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_PL_GENITIVE[d.getMonth()]}`;
}

/**
 * „12 grudnia, 18:00” — data i godzina razem, w jednym kawałku tekstu.
 *
 * Lista najbliższych zajęć u rodzica trzymała je w dwóch miejscach: data
 * w wierszu pod nazwą, godzina w kwadracie z trójliterowym skrótem typu
 * („MEC 18:00”). Rodzic musiał zestawiać je wzrokiem, a „MEC” nic nie mówił.
 * Godzina w bazie ma format `HH:MM:SS` — sekundy w planie zajęć nie istnieją,
 * więc obcinamy je do `HH:MM`.
 *
 * Nazwy miesięcy bierzemy z tablicy w tym pliku (jak `formatDzienMiesiacPL`),
 * żeby wynik nie zależał od wersji ICU w Node. Przy nieczytelnej dacie
 * zwracamy wejście zamiast „NaN” — pusta karta jest lepsza niż błąd w UI.
 *
 * Trzeci argument to opcjonalny czas trwania (`treningi.czas_trwania_min`).
 * Gdy go podasz, w miejscu godziny startu pojawia się przedział — „12 grudnia,
 * 17:00–18:30”; bez niego wynik jest identyczny jak dotąd („12 grudnia, 17:00”).
 */
export function formatDzienGodzinaPL(
  iso: string,
  godzina: string,
  czasTrwaniaMin?: number | null,
): string {
  const godzinaKrotka = formatujPrzedzialGodzin(godzina, czasTrwaniaMin);
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) {
    return [iso, godzinaKrotka].filter(Boolean).join(', ');
  }
  return `${d.getDate()} ${MONTHS_PL_GENITIVE[d.getMonth()]}, ${godzinaKrotka}`;
}
