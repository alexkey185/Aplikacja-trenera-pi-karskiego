import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Palmtree } from 'lucide-react';

import { getActiveDruzynaIdFast, getDruzyny } from '@/lib/druzyny';
import { createClient } from '@/lib/supabase/server';
import { grupujOkresy, type OkresWolny } from '@/lib/okresy-wolne';
import { OkresyWolnePanel } from '../OkresyWolnePanel';

export const dynamic = 'force-dynamic';

/**
 * Okresy wolne (wakacje, ferie, przerwa świąteczna) — własna trasa.
 *
 * Wcześniej lista i formularz stali kartą pod panelem dnia w prawej kolumnie
 * kalendarza. Karta rozpychała kolumnę w dół (na telefonie wypadała pod siatką,
 * czyli poza pierwszym ekranem), a żółty baner przerwy pojawiał się w dwóch
 * miejscach naraz — w karcie i w panelu dnia. Teraz kalendarz prowadzi tutaj
 * przyciskiem w pasku miesiąca, a baner przerwy jest tylko w panelu dnia.
 *
 * Formularz jest tu rozwinięty od razu (`domyslnieOtwarty`): kto wchodzi na tę
 * stronę, ten chce przerwę dodać albo skasować — na kalendarzu panel był
 * zwinięty do jednego linku, bo tam to funkcja drugorzędna.
 */
export default async function OkresyWolnePage() {
  const supabase = await createClient();
  const druzynaId = await getActiveDruzynaIdFast();
  if (!druzynaId) redirect('/druzyny/nowa');

  const druzyny = await getDruzyny();
  const teamIds = druzyny.map((druzyna) => druzyna.id);

  // Bez okna dat: to jedyne miejsce, w którym przerwę można usunąć, więc lista
  // musi pokazywać także zeszłoroczne wakacje. Wierszy jest kilka rocznie.
  const { data: okresy, error } = await supabase
    .from('okresy_wolne')
    .select('id, druzyna_id, nazwa, od, do_dnia')
    .in('druzyna_id', teamIds)
    .order('od');

  // Brak tabeli (migracja jeszcze nie wdrożona) nie może wywalić całej strony —
  // pokazujemy pustą listę i formularz, tak jak kalendarz.
  if (error) console.error('Nie udało się pobrać okresów wolnych:', error.message);

  const okresyWolne: OkresWolny[] = okresy ?? [];

  return (
    <div className="max-w-2xl">
      {/* Nagłówek jak w pozostałych podstronach kalendarza (`nowy`, `edytuj`,
          `obecnosc`): strzałka wstecz, kolorowa ikona i tytuł widoczny także na
          telefonie. `PageHeader` ukrywa tytuł na małych ekranach, a tutaj jest
          jedynym miejscem, które mówi, gdzie trener wszedł. */}
      <header className="mb-5 flex items-center gap-3 animate-fadeIn">
        <Link
          href="/kalendarz"
          aria-label="Wróć do kalendarza"
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-line bg-surface-1/70 text-fg backdrop-blur-md transition-colors hover:bg-surface-1"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-700 opacity-60 blur-lg" />
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 shadow-lg">
              <Palmtree className="h-5 w-5 text-fg" strokeWidth={2.5} aria-hidden="true" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">Okresy wolne</h1>
            <p className="truncate text-xs text-fg-muted">
              Przerwy w treningach: wakacje, ferie, święta
            </p>
          </div>
        </div>
      </header>

      <p className="mb-3 text-[11px] leading-relaxed text-fg-muted">
        Przerwa maluje dni w kalendarzu na żółto i pokazuje się w panelu dnia. Kalendarz rysuje
        przerwy drużyny wybranej w przełączniku u góry, a ta lista pokazuje zawsze wszystkie
        przerwy Twoich drużyn.
      </p>

      <OkresyWolnePanel
        okresy={okresyWolne}
        druzyny={druzyny.map((druzyna) => ({ id: druzyna.id, nazwa: druzyna.nazwa }))}
        aktywnaDruzynaId={druzynaId}
        domyslnieOtwarty={grupujOkresy(okresyWolne).length === 0}
      />
    </div>
  );
}
