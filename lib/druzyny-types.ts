export type DruzynaRola = 'admin' | 'trener';

export type Druzyna = {
  id: string;
  nazwa: string;
  rocznik: number | null;
  kolor: string;
  logo_url: string | null;
  rola: DruzynaRola;
};