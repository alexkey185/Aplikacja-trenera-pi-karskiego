import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getActiveDruzynaIdFast, getDruzyny } from '@/lib/druzyny';
import { pobierzObiektIdWydarzenia, pobierzObiektyDruzyny } from '@/lib/obiekty-dane';
import { EdytujForm } from './EdytujForm';
import { OdwolajZajecia } from './OdwolajZajecia';
import { SzybkieAkcje } from './SzybkieAkcje';
import { ArrowLeft, Pencil } from 'lucide-react';

export default async function EdytujTreningPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const treningId = Number(id);
  if (!Number.isInteger(treningId) || treningId <= 0) notFound();

  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  // Bez filtra aktywnej drużyny: trener prowadzi kilka roczników, a kalendarz
  // i pulpit listują wydarzenia wszystkich jego drużyn. Dostęp zawęża RLS
  // (`team_role_is_member`), więc wcześniejszy filtr po `druzyna_id` zwracał
  // 404 na treningu innej drużyny tego samego trenera.
  const { data: trening, error } = await supabase
    .from('treningi')
    .select('id, data, godzina, typ, przeciwnik, miejsce, notatki, cykl_id, is_home, wynik_gospodarzy, wynik_gosci, odwolany, odwolany_at, powod_odwolania, czas_trwania_min, druzyna_id')
    .eq('id', treningId)
    .maybeSingle();

  if (error || !trening) notFound();

  // Drużyna wydarzenia (może być inna niż aktywna) — pokazujemy ją w nagłówku.
  const { data: druzynaWydarzenia } = await supabase
    .from('druzyny')
    .select('nazwa, rocznik')
    .eq('id', trening.druzyna_id)
    .maybeSingle();

  // Podpowiedzi w polu „Miejsce” to obiekty drużyny WYDARZENIA (nie aktywnej).
  // Link „Zarządzaj obiektami →” tylko dla kierownika tej drużyny — prowadzi do
  // zakładki „Obiekty” modułu Klub z ustawionym filtrem drużyny wydarzenia.
  const [obiekty, druzyny, obiektId] = await Promise.all([
    pobierzObiektyDruzyny(supabase, trening.druzyna_id),
    getDruzyny(),
    pobierzObiektIdWydarzenia(supabase, trening.id),
  ]);
  const rolaWydarzenia = druzyny.find((d) => d.id === trening.druzyna_id)?.rola;
  const linkObiektow =
    rolaWydarzenia === 'admin' ? `/klub?tab=obiekty&druzyna=${trening.druzyna_id}` : null;

  return (
    <div className="max-w-2xl">
      <header className="mb-8 flex items-center gap-3 animate-fadeIn">
        <Link href={`/kalendarz/${trening.id}/obecnosc`} className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="hidden md:block absolute inset-0 bg-gradient-to-br from-blue-400 to-blue-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700 flex items-center justify-center shadow-lg">
              <Pencil className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">
              Edytuj wydarzenie
            </h1>
            {druzynaWydarzenia && (
              <p className="text-xs text-fg-muted truncate">
                {druzynaWydarzenia.rocznik ? `${druzynaWydarzenia.rocznik} · ` : ''}
                {druzynaWydarzenia.nazwa}
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Pasek „1-klik na boisku” — przed formularzem, bo to najszybsza akcja
          trenera z telefonem w ręku (hala, zbiórka wcześniej, kopiuj na WhatsApp). */}
      <SzybkieAkcje
        id={trening.id}
        typ={trening.typ}
        data={trening.data}
        godzina={trening.godzina}
        notatki={trening.notatki}
      />

      <EdytujForm
        trening={{ ...trening, obiekt_id: obiektId }}
        obiekty={obiekty}
        linkObiektow={linkObiektow}
      />

      {/* Odwołanie zajęć żyje obok formularza, nie w nim: to inna decyzja niż
          „zapisz zmiany” i nie może się zapisać przypadkiem razem z edycją. */}
      <OdwolajZajecia
        id={trening.id}
        odwolany={trening.odwolany}
        powodOdwolania={trening.powod_odwolania}
        typ={trening.typ}
        data={trening.data}
        godzina={trening.godzina}
      />
    </div>
  );
}