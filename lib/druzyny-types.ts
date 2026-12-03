export type Druzyna = {
  id: string;
  nazwa: string;
  rocznik: number | null;
  kolor: string;
  logo_url: string | null;
  rola: 'admin' | 'trener' | 'viewer';
};