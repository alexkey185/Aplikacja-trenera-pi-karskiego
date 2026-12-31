import 'server-only';

import type { AuthUser } from './auth';
import { getAuthUser } from './auth';
import { getActiveDruzyna, getActiveDruzynaId, getDruzyny, type Druzyna } from './druzyny';
import { czyKierownikKlubu, druzynyZarzadzane } from './klub';
import {
  obliczSlupki,
  obliczStatystykiZakresu,
  obliczWierszeDruzyn,
  porownajKwartaly,
  type DruzynaStat,
  type PozycjaPorownaniaKwartalow,
  type SlupekDanych,
  type StatystykiZakresu,
  type WierszDruzyny,
} from './statystyki-obliczenia';
import {
  graniceNawigacjiLat,
  graniceNawigacjiMiesiecy,
  miesiaceKwartalu,
  normalizujWyborOkresu,
  okresDlaWyboru,
  poprzedniOkres,
  slupkiWykresu,
  type Okres,
  type WyborOkresu,
} from './statystyki-okres';
import {
  normalizujFiltrTypu,
  type FiltrTypu,
} from './statystyki-filtr';
import {
  pobierzDaneStatystyk,
  pobierzTrenerowDruzyn,
  type DaneStatystyk,
} from './statystyki-serwer';

export type ParametryStatystyk = {
  okres?: string | string[];
  rok?: string | string[];
  q?: string | string[];
  m?: string | string[];
  typ?: string | string[];
  druzyna?: string | string[];
};

export type WidokStatystyk = {
  user: AuthUser | null;
  druzyny: Druzyna[];
  aktywnaDruzyna: Druzyna | null;
  zarzadzane: Druzyna[];
  /** Widok klubu (multi-team) — kierownik zarządzający więcej niż 1 drużyną. */
  czyKlub: boolean;
  wybor: WyborOkresu;
  okres: Okres;
  filtrTypu: FiltrTypu;
  /** Wybrany rocznik w widoku klubu (`?druzyna=`) albo `null` = cały klub. */
  wybranaDruzynaId: string | null;
  /** Drużyny w bieżącym zakresie (1 drużyna albo wybrana / wszystkie zarządzane). */
  zakresDruzyny: DruzynaStat[];
  /** Wszystkie zarządzane drużyny z trenerami — tabela rankingu drużyn. */
  wszystkieDruzynyKlubu: DruzynaStat[];
  statystyki: StatystykiZakresu;
  /** Średnia frekwencja poprzedniego okresu (do różnicy w pp). */
  poprzedniProcent: number | null;
  slupki: SlupekDanych[];
  porownanie: PozycjaPorownaniaKwartalow[];
  wierszeDruzyn: WierszDruzyny[];
  najstarszaData: string | null;
  graniceMiesiecy: { min: string; max: string };
  graniceLat: { min: number; max: number };
  miesiaceKwartalu: { iso: string; nazwa: string }[] | null;
  /** Surowce do macierzy PDF — używane tylko przez stronę wydruku. */
  dane: DaneStatystyk;
};

function najwczesniejszaData(daty: readonly string[]): string {
  return daty.reduce((min, data) => (data < min ? data : min), daty[0] ?? '9999-12-31');
}

/**
 * Wspólny kontekst ekranu `/statystyki` i jego wydruku `/statystyki/druk`.
 *
 * Rozpoznanie roli idzie za modelem uprawnień: `getDruzyny()` zwraca właściciela
 * drużyny już jako `admin` (`resolveDruzynaRola`), więc kierownikiem klubu jest
 * każdy, kto administruje choć jedną drużyną. Widok klubu (multi-team)
 * włączamy przy więcej niż 1 zarządzanej drużynie — przy jednej zostaje spójny
 * widok trenera bez pustych bloków.
 */
export async function pobierzWidokStatystyk({
  params,
  dzis,
}: {
  params: ParametryStatystyk;
  dzis: string;
}): Promise<WidokStatystyk | null> {
  const druzynaId = await getActiveDruzynaId();
  if (!druzynaId) return null;

  const [user, aktywnaDruzyna, druzyny] = await Promise.all([
    getAuthUser(),
    getActiveDruzyna(),
    getDruzyny(),
  ]);
  const zarzadzane = druzynyZarzadzane(druzyny);
  const czyKlub = zarzadzane.length > 1;

  const wybor = normalizujWyborOkresu(params, dzis);
  const okres = okresDlaWyboru(wybor, dzis);
  const poprzedni = poprzedniOkres(wybor, dzis);
  const filtrTypu = normalizujFiltrTypu(
    Array.isArray(params.typ) ? params.typ[0] : params.typ,
  );
  const slupkiOkresu = slupkiWykresu(wybor, dzis);
  const odDanych = najwczesniejszaData([
    okres.od,
    poprzedni.od,
    ...slupkiOkresu.map((s) => s.od),
    `${wybor.rok}-01-01`,
  ]);

  const surowyParamDruzyny = Array.isArray(params.druzyna)
    ? params.druzyna[0]
    : params.druzyna;
  const wybranaDruzynaId =
    czyKlub && surowyParamDruzyny && zarzadzane.some((d) => d.id === surowyParamDruzyny)
      ? surowyParamDruzyny
      : null;

  const druzynyDanych = czyKlub ? zarzadzane : aktywnaDruzyna ? [aktywnaDruzyna] : [];
  const idDoPobrania = druzynyDanych.map((d) => d.id);

  const [dane, trenerzy] = await Promise.all([
    pobierzDaneStatystyk({ druzynaIds: idDoPobrania, od: odDanych, doDnia: dzis }),
    pobierzTrenerowDruzyn(druzynyDanych),
  ]);

  const naStat = (d: Druzyna): DruzynaStat => ({
    id: d.id,
    nazwa: d.nazwa,
    rocznik: d.rocznik ?? null,
    kolor: d.kolor ?? null,
    logoUrl: d.logo_url ?? null,
    trener: trenerzy[d.id] ?? null,
  });
  const wszystkieDruzynyKlubu = druzynyDanych.map(naStat);
  const zakresDruzyny = wybranaDruzynaId
    ? wszystkieDruzynyKlubu.filter((d) => d.id === wybranaDruzynaId)
    : wszystkieDruzynyKlubu;

  const miesiaceKwart = okres.tryb === 'kwartal' ? miesiaceKwartalu(wybor.rok, wybor.kwartal) : null;

  const wspolne = {
    zawodnicy: dane.zawodnicy,
    wydarzenia: dane.wydarzenia,
    obecnosci: dane.obecnosci,
    dzis,
    filtrTypu,
  };

  const statystyki = obliczStatystykiZakresu({
    ...wspolne,
    druzyny: zakresDruzyny,
    zawodnicyZKontem: dane.zawodnicyZKontem,
    od: okres.od,
    doDnia: okres.do,
    miesiaceKwartalu: miesiaceKwart ? miesiaceKwart.map((m) => m.iso) : null,
  });

  const statystykiPoprzednie = obliczStatystykiZakresu({
    ...wspolne,
    druzyny: zakresDruzyny,
    od: poprzedni.od,
    doDnia: poprzedni.do,
  });

  const slupki = obliczSlupki({
    ...wspolne,
    slupki: slupkiOkresu,
    druzyny: zakresDruzyny,
  });

  const porownanie = porownajKwartaly({
    ...wspolne,
    rok: wybor.rok,
    druzyny: zakresDruzyny,
  });

  const wierszeDruzyn = czyKlub
    ? obliczWierszeDruzyn({
        ...wspolne,
        druzyny: wszystkieDruzynyKlubu,
        od: okres.od,
        doDnia: okres.do,
      })
    : [];

  return {
    user,
    druzyny,
    aktywnaDruzyna,
    zarzadzane,
    czyKlub,
    wybor,
    okres,
    filtrTypu,
    wybranaDruzynaId,
    zakresDruzyny,
    wszystkieDruzynyKlubu,
    statystyki,
    poprzedniProcent: statystykiPoprzednie.procent,
    slupki,
    porownanie,
    wierszeDruzyn,
    najstarszaData: dane.najstarszaData,
    graniceMiesiecy: graniceNawigacjiMiesiecy(dane.najstarszaData, dzis),
    graniceLat: graniceNawigacjiLat(dane.najstarszaData, dzis),
    miesiaceKwartalu: miesiaceKwart,
    dane,
  };
}

/** Czy użytkownik jest kierownikiem (dla banera ról w UI i nawigacji). */
export function rolaWidoku(widok: Pick<WidokStatystyk, 'czyKlub' | 'druzyny'>): 'kierownik' | 'trener' {
  if (widok.czyKlub) return 'kierownik';
  return czyKierownikKlubu(widok.druzyny) ? 'kierownik' : 'trener';
}
