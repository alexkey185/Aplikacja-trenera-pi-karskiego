export type DruzynaRola = 'admin' | 'trener';

/** Rola członkostwa — kadra + rodzic (rodzic nie ma uprawnień kadry). */
export type DruzynaRolaCzlonka = DruzynaRola | 'rodzic';

export type Druzyna = {
  id: string;
  nazwa: string;
  rocznik: number | null;
  kolor: string;
  logo_url: string | null;
  rola: DruzynaRolaCzlonka;
};