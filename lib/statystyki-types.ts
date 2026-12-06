/**
 * Typy współdzielone przez serwerową stronę statystyk i jej kliencki widok.
 * Wcześniej oba pliki operowały na `any`, przez co literówka w nazwie pola
 * (np. `procent` vs `procents`) wychodziła dopiero jako `undefined` w UI.
 */

export type Zakres = { od: string; do: string; label: string; typ: string };

export type WierszRankingu = {
  id: number;
  imie: string;
  nazwisko: string;
  wpisy: number;
  obecnosci: number;
  procent: number;
};

export type RankingZBraki = WierszRankingu & { brakuje: number };

export type MiesiacStat = {
  iso: string;
  label: string;
  treningi: number;
  procent: number | null;
};

export type TreningBezWpisow = {
  id: number;
  data: string;
  godzina?: string;
  typ?: string;
};

export type StatystykiClientProps = {
  zakres: Zakres;
  totalTreningi: number;
  totalWpisy: number;
  obecniRazem: number;
  procentOgolem: number;
  treningiZWpisami: number;
  treningiBezWpisow: TreningBezWpisow[];
  rankingZBraki: RankingZBraki[];
  liczbaDoPoprawy: number;
  miesiaceWykres: MiesiacStat[];
  najlepszy?: MiesiacStat;
  m?: string;
};
