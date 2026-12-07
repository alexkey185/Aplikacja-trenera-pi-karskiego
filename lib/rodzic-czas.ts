import { TIMEZONE } from '@/lib/dates';

/**
 * „Kiedy to jest?” w języku rodzica — etykieta nad listą zajęć.
 *
 * Lista „Najbliższe zajęcia” pokazuje datę i godzinę, ale rodzicowi w biegu
 * (na telefonie, przed treningiem) potrzebne jest jedno słowo: **dziś**,
 * **jutro**, **za 3 dni**. Dlatego data jest liczona w strefie Europe/Warsaw,
 * a nie w strefie serwera — Vercel chodzi w UTC, więc bez tego w nocy
 * „dzisiejszy” trening z 18:00 wypadałby w innym dniu.
 */

const FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Ile trwają typowe zajęcia — po tym czasie etykieta „trwa” znika. */
const CZAS_TRWANIA_MIN = 120;

export type ZnacznikDnia = {
  /** Krótka etykieta: `trwa`, `dziś`, `jutro`, `za 3 dni`. */
  etykieta: string;
  /** `true` dla zajęć, które już trwają albo zaczynają się dzisiaj. */
  pilny: boolean;
};

function terazWT(teraz: Date): { data: string; minuty: number } {
  const czesci = FORMATTER.formatToParts(teraz);
  const czesc = (typ: string) => czesci.find((wartosc) => wartosc.type === typ)?.value ?? '';
  return {
    data: `${czesc('year')}-${czesc('month')}-${czesc('day')}`,
    minuty: Number(czesc('hour')) * 60 + Number(czesc('minute')),
  };
}

/** Data + `n` dni w formacie ISO (bez stref — operujemy na stringach z bazy). */
function przesunDate(iso: string, dni: number): string {
  const [rok, miesiac, dzien] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(rok, miesiac - 1, dzien + dni));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${data.getUTCFullYear()}-${pad(data.getUTCMonth() + 1)}-${pad(data.getUTCDate())}`;
}

export function znacznikDnia(
  data: string,
  godzina: string,
  teraz: Date = new Date(),
): ZnacznikDnia | null {
  const start = godzina.slice(0, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(start)) return null;

  const biezace = terazWT(teraz);

  if (data === biezace.data) {
    const startMinuty = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
    const trwa = biezace.minuty >= startMinuty && biezace.minuty < startMinuty + CZAS_TRWANIA_MIN;
    return trwa ? { etykieta: 'trwa', pilny: true } : { etykieta: 'dziś', pilny: true };
  }

  if (data === przesunDate(biezace.data, 1)) {
    return { etykieta: 'jutro', pilny: false };
  }

  // Do tygodnia liczymy „za N dni” — dalej data w nagłówku wystarcza i nie
  // zaśmiecamy kafelka etykietą, która nic nie wnosi.
  for (let dni = 2; dni <= 7; dni += 1) {
    if (data === przesunDate(biezace.data, dni)) {
      return { etykieta: `za ${dni} dni`, pilny: false };
    }
  }

  return null;
}
