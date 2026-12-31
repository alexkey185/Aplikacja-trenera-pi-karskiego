/**
 * Typy współdzielone przez serwerową stronę statystyk i jej kliencki widok.
 * Wszystko, co przechodzi z serwera do klienta, jest zwykłymi obiektami
 * (bez klas i funkcji) — dzięki temu RSC serializuje props bez niespodzianek.
 */

import type { Druzyna } from './druzyny-types';
import type { FiltrTypu } from './statystyki-filtr';
import type {
  PozycjaPorownaniaKwartalow,
  SlupekDanych,
  StatystykiZakresu,
  WierszDruzyny,
} from './statystyki-obliczenia';
import type { Okres, WyborOkresu } from './statystyki-okres';

export type StatystykiClientProps = {
  /** Dzisiejsza data w strefie Europe/Warsaw (`YYYY-MM-DD`). */
  dzis: string;
  wybor: WyborOkresu;
  okres: Okres;
  filtrTypu: FiltrTypu;
  /** Widok klubu (kierownik > 1 drużyny) czy widok trenera. */
  czyKlub: boolean;
  druzyny: Druzyna[];
  aktywnaDruzynaId: string;
  aktywnaDruzynaNazwa: string | null;
  aktywnaDruzynaLogoUrl: string | null;
  /** Drużyny w bieżącym zakresie (do pigułek klubu). */
  zakresDruzyny: { id: string; nazwa: string; rocznik: number | null }[];
  /** Wszystkie zarządzane drużyny (tabela rankingu drużyn). */
  wszystkieDruzynyKlubu: {
    id: string;
    nazwa: string;
    rocznik: number | null;
    trener: string | null;
  }[];
  wybranaDruzynaId: string | null;
  statystyki: StatystykiZakresu;
  poprzedniProcent: number | null;
  slupki: SlupekDanych[];
  porownanie: PozycjaPorownaniaKwartalow[];
  wierszeDruzyn: WierszDruzyny[];
  graniceMiesiecy: { min: string; max: string };
  graniceLat: { min: number; max: number };
  miesiaceKwartalu: { iso: string; nazwa: string }[] | null;
  rokPorownania: number;
};
