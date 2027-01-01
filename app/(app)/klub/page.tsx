import { redirect } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import { getActiveDruzynaId, isParentOnly } from '@/lib/druzyny';
import { getDzisISO } from '@/lib/dates';
import {
  getKontekstKlubu,
  pobierzDziennikZmian,
  pobierzDruzynyDoPrzekazania,
  pobierzPrzegladKlubu,
} from '@/lib/klub-serwer';
import {
  normalizujFiltrAudytu,
  normalizujMiesiac,
  normalizujOkresRaportu,
  normalizujRodzajRaportu,
  normalizujTabKlubu,
  przygotujDziennik,
} from '@/lib/klub';
import { normalizujFiltrObiektow } from '@/lib/obiekty';
import { pobierzObiektyDruzyn } from '@/lib/obiekty-dane';
import { createClient } from '@/lib/supabase/server';
import { KlubTabs } from './KlubTabs';
import { PrzegladKlubu } from './PrzegladKlubu';
import { RaportyKlubu } from './RaportyKlubu';
import { ObiektyKlubu } from './ObiektyKlubu';
import { KlubWlasnosc } from './KlubWlasnosc';
import { PrzekazanieWlasnosci } from './PrzekazanieWlasnosci';
import { DziennikZmian } from './DziennikZmian';

/**
 * Moduł Klubu — trasa `/klub` z 5 zakładkami
 * (`?tab=przeglad|raporty|obiekty|klub|dziennik`).
 *
 * Dostęp: wyłącznie właściciel (`druzyny.user_id = auth.uid()`) albo zaproszony
 * kierownik (`druzyna_czlonkowie.rola = 'admin'`) w co najmniej jednej drużynie.
 * Sprawdzenie jest tutaj (serwer) i dodatkowo w bazie: RLS polityk drużyn,
 * `team_role_is_manager` w RPC i filtry zapytań. Trener bez roli kierownika
 * trafia z powrotem na `/dashboard`, rodzic na `/rodzic` (decyzję o rodzicu
 * podejmuje też layout `(app)`, ale trasa nie może na nim polegać).
 */
export default async function KlubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { user, druzyny, zarzadzane, czyKierownik } = await getKontekstKlubu();

  if (!user) redirect('/auth/login');
  if (!czyKierownik) {
    if (await isParentOnly()) redirect('/rodzic');
    redirect('/dashboard');
  }

  const tab = normalizujTabKlubu(params.tab);
  const dzis = getDzisISO();
  const miesiac = normalizujMiesiac(params.miesiac, dzis);
  const activeId = await getActiveDruzynaId();
  const aktywnaDruzyna = druzyny.find((druzyna) => druzyna.id === activeId) ?? null;

  let tresc: React.ReactNode = null;

  if (tab === 'przeglad') {
    const przeglad = await pobierzPrzegladKlubu({ zarzadzane, miesiac, dzis });
    tresc = <PrzegladKlubu przeglad={przeglad} miesiac={miesiac} />;
  } else if (tab === 'raporty') {
    const druzynaParam = typeof params.druzyna === 'string' ? params.druzyna : 'wszystkie';
    const druzynaId =
      druzynaParam !== 'wszystkie' && zarzadzane.some((d) => d.id === druzynaParam)
        ? druzynaParam
        : 'wszystkie';
    tresc = (
      <RaportyKlubu
        druzyny={zarzadzane.map((druzyna) => ({ id: druzyna.id, nazwa: druzyna.nazwa }))}
        dzis={dzis}
        poczatkowe={{
          druzynaId,
          okres: normalizujOkresRaportu(params.okres),
          miesiac,
          rodzaj: normalizujRodzajRaportu(params.rodzaj),
        }}
      />
    );
  } else if (tab === 'obiekty') {
    const supabase = await createClient();
    const druzynaIds = zarzadzane.map((druzyna) => druzyna.id);
    const obiekty = await pobierzObiektyDruzyn(supabase, druzynaIds);
    tresc = (
      <ObiektyKlubu
        druzyny={zarzadzane.map((druzyna) => ({
          id: druzyna.id,
          nazwa: druzyna.nazwa,
          kolor: druzyna.kolor,
        }))}
        obiekty={obiekty}
        poczatkowyFiltr={normalizujFiltrObiektow(params.druzyna, druzynaIds)}
      />
    );
  } else if (tab === 'klub') {
    const doPrzekazania = await pobierzDruzynyDoPrzekazania(user.id, zarzadzane);
    tresc = (
      <div className="space-y-4">
        <KlubWlasnosc
          druzyny={zarzadzane.map((druzyna) => ({ id: druzyna.id, nazwa: druzyna.nazwa }))}
        />
        {doPrzekazania.length > 0 ? (
          <PrzekazanieWlasnosci druzyny={doPrzekazania} />
        ) : (
          <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
            <h2 className="text-sm font-bold text-fg">Przekaż rolę Właściciela</h2>
            <p className="mt-2 text-xs text-fg-muted">
              Nie masz drużyn z aktywnym kierownikiem do przekazania. Zaproś kierownika w
              ustawieniach drużyny (`/druzyny/[id]/edytuj`), a po przyjęciu zaproszenia
              pojawi się tutaj możliwość przekazania własności.
            </p>
          </section>
        )}
        <section className="rounded-2xl border border-line bg-surface-1/80 p-4">
          <h2 className="text-sm font-bold text-fg">Usuwanie drużyny</h2>
          <p className="mt-2 text-xs text-fg-muted">
            Usunięcie drużyny jest dostępne wyłącznie dla jej właściciela — zaproszony
            kierownik nie może skasować cudzej drużyny ani jej historii. Przycisk usuwania
            znajdziesz w ustawieniach drużyny (`/druzyny/[id]/edytuj`).
          </p>
        </section>
      </div>
    );
  } else {
    const wpisy = await pobierzDziennikZmian(
      zarzadzane.map((druzyna) => druzyna.id),
      100,
    );
    const nazwyDruzyn = Object.fromEntries(
      zarzadzane.map((druzyna) => [druzyna.id, druzyna.nazwa]),
    );
    tresc = (
      <DziennikZmian
        zdarzenia={przygotujDziennik(wpisy, nazwyDruzyn)}
        poczatkowyFiltr={normalizujFiltrAudytu(params.filtr)}
      />
    );
  }

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-4 sm:mb-6">
        <PageHeader
          title="Klub"
          icon={Building2}
          logoUrl={aktywnaDruzyna?.logo_url ?? null}
          actions={<TopBar druzyny={druzyny} activeId={activeId} />}
        />
        <h1 className="mt-1 text-xl font-bold text-fg md:hidden">Klub</h1>
      </header>
      <KlubTabs aktywna={tab} />
      {tresc}
    </div>
  );
}
