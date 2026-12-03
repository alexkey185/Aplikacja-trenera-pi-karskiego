import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getActiveDruzyna, getDruzyny } from '@/lib/druzyny';
import { getDzisISO } from '@/lib/dates';
import { KadraClient } from './KadraClient';
import { TopBar } from '@/components/TopBar';

// KLUCZOWA ZMIANA: Wyłączamy cache dla widoku Kadry
export const dynamic = 'force-dynamic';

type TreningZObecnoscia = {
  id: number;
  data: string;
  godzina: string;
  typ: string;
  obecnosc: { zawodnik_id: number; status: string }[];
};

export default async function Kadra() {
  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const dzisISO = getDzisISO();

  const [activeDruzyna, druzyny, zawodnicyRes, treningiRes, frekwencjaRes] = await Promise.all([
    getActiveDruzyna(),
    getDruzyny(),
    supabase
      .from('zawodnicy')
      .select('id, imie, nazwisko, rocznik, pozycja, numer, kontakt_rodzica, notatki')
      .eq('druzyna_id', druzynaId),
    supabase
      .from('treningi')
      .select('id, data, godzina, typ, obecnosc (zawodnik_id, status)')
      .eq('druzyna_id', druzynaId)
      .lte('data', dzisISO)
      .order('data', { ascending: false })
      .order('godzina', { ascending: false })
      .limit(5),
    supabase.rpc('get_frekwencja_zawodnikow', { p_druzyna_id: druzynaId }),
  ]);

  const last5Raw = (treningiRes.data ?? []) as unknown as TreningZObecnoscia[];
  const last5 = last5Raw.map((t) => ({ id: t.id, data: t.data, godzina: t.godzina, typ: t.typ }));
  const obecnosci = last5Raw.flatMap((t) =>
    (t.obecnosc ?? []).map((o) => ({ zawodnik_id: o.zawodnik_id, trening_id: t.id, status: o.status }))
  );

  return (
    <KadraClient
      zawodnicy={zawodnicyRes.data ?? []}
      last5={last5}
      obecnosci={obecnosci}
      frekwencja={frekwencjaRes.data ?? []}
      logoUrl={activeDruzyna?.logo_url ?? null}
      topBar={<TopBar druzyny={druzyny} activeId={druzynaId} />}
    />
  );
}