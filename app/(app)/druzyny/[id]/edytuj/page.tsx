import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getDruzyny } from '@/lib/druzyny';
import { getAuthUserId } from '@/lib/auth';
import { daneProfilu } from '@/lib/profil';
import { DruzynaDangerZone, EdytujDruzynaForm } from './EdytujDruzynaForm';
import { DruzynaMembersManager } from './DruzynaMembersManager';
import type { Invitation, TeamMember } from './DruzynaMembersManager';
import { ArrowLeft, ChevronRight, MapPin, Pencil } from 'lucide-react';

export default async function EdytujDruzyna({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!id) notFound();

  const druzyny = await getDruzyny();
  const targetDruzyna = druzyny.find((d) => d.id === id);

  if (!targetDruzyna || targetDruzyna.rola !== 'admin') {
    redirect('/druzyny');
  }

  // Sesję weryfikuje proxy (getClaims), a dostęp do drużyny — getDruzyny() powyżej.
  const userId = await getAuthUserId();
  const supabase = await createClient();

  // Imię i nazwisko zapraszającego trafia do treści maila („Tu Adam Pilny.
  // Zapraszam Cię…”) — zaproszenie z imieniem wygląda jak wiadomość od
  // człowieka, a nie anonimowa wysyłka. Gdy metadanych brak, mail zostaje
  // bez tego zdania, a nie z „null”.
  const { data: { user: zapraszajacyUser } } = await supabase.auth.getUser();
  const profilZapraszajacego = daneProfilu(zapraszajacyUser?.user_metadata ?? null);
  const zapraszajacy =
    [profilZapraszajacego.imie, profilZapraszajacego.nazwisko].filter(Boolean).join(' ') ||
    zapraszajacyUser?.email ||
    null;

  const { data: druzyna, error } = await supabase
    .from('druzyny')
    .select('id, nazwa, rocznik, kolor, logo_url, user_id')
    .eq('id', id)
    .single();

  if (error || !druzyna) notFound();

  const { count: liczbaZawodnikow } = await supabase
    .from('zawodnicy')
    .select('id', { count: 'exact', head: true })
    .eq('druzyna_id', id);

  const { count: liczbaTreningow } = await supabase
    .from('treningi')
    .select('id', { count: 'exact', head: true })
    .eq('druzyna_id', id);

  const [{ data: members, error: membersError }, { data: invitations, error: invitationsError }] =
    await Promise.all([
      supabase
        .from('druzyna_czlonkowie')
        .select('id, email, rola, created_at, user_id')
        .eq('druzyna_id', id)
        .in('rola', ['admin', 'trener'])
        .order('created_at', { ascending: true }),
      supabase
        .from('druzyna_zaproszenia')
        .select('id, email, expires_at, rola')
        .eq('druzyna_id', id)
        .in('rola', ['admin', 'trener'])
        .is('accepted_at', null)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }),
    ]);

  if (membersError) {
    throw new Error(`Nie udało się pobrać trenerów drużyny: ${membersError.message}`);
  }
  if (invitationsError) {
    throw new Error(`Nie udało się pobrać zaproszeń: ${invitationsError.message}`);
  }

  const teamMembers = (members ?? [])
    .filter((member): member is typeof member & { user_id: string } => member.user_id !== null)
    .filter((member) => member.user_id !== druzyna.user_id)
    .filter((member) => member.rola === 'admin' || member.rola === 'trener');
  const admin = createAdminClient();
  const membersWithNames = await Promise.all(
    teamMembers.map(async (member) => {
      const { data, error: memberUserError } = await admin.auth.admin.getUserById(member.user_id);
      if (memberUserError) {
        throw new Error(`Nie udało się pobrać profilu członka drużyny: ${memberUserError.message}`);
      }

      const metadata = data.user.user_metadata as Record<string, unknown>;
      const imie = typeof metadata.imie === 'string' ? metadata.imie.trim() : '';
      const nazwisko = typeof metadata.nazwisko === 'string' ? metadata.nazwisko.trim() : '';
      const fullName = typeof metadata.full_name === 'string' ? metadata.full_name.trim() : '';
      const name = [imie, nazwisko].filter(Boolean).join(' ') || fullName || null;

      return { ...member, name };
    }),
  );

  // Rola w bazie to `text` (nullable), a lista trenerów jest już odfiltrowana
  // do 'admin'/'trener' — zawężamy typ jawnie, żeby widok nie przyjmował
  // dowolnego stringa (generowane typy z bazy robią z tej kolumny `string | null`).
  const membersDoWidoku: TeamMember[] = membersWithNames.map((member) => ({
    id: member.id,
    email: member.email,
    name: member.name,
    rola: member.rola === 'admin' ? 'admin' : 'trener',
    created_at: member.created_at,
  }));

  // Zaproszenie do kadry zawsze ma e-mail — zaproszenie „na numer” powstaje
  // wyłącznie dla roli 'rodzic'. Generowane typy nie zawężają tego po `rola`,
  // więc odsiewamy `null` tutaj, zamiast rozluźniać typ całego widoku.
  const zaproszeniaDoWidoku: Invitation[] = (invitations ?? [])
    .filter((zaproszenie) => zaproszenie.email !== null)
    .map((zaproszenie) => ({
      id: zaproszenie.id,
      email: zaproszenie.email as string,
      expires_at: zaproszenie.expires_at,
      rola: zaproszenie.rola === 'admin' ? 'admin' : 'trener',
    }));

  return (
    <div className="max-w-6xl">
      <header className="mb-8 flex items-center gap-3 animate-fadeIn">
        <Link
          href="/druzyny"
          className="w-10 h-10 rounded-xl bg-surface-1/70 hover:bg-surface-1 backdrop-blur-md border border-line flex items-center justify-center text-fg transition-colors flex-shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-blue-700 rounded-2xl blur-lg opacity-60" />
            <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700 flex items-center justify-center shadow-lg">
              <Pencil className="w-5 h-5 text-fg" strokeWidth={2.5} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold leading-tight text-fg drop-shadow-lg">
              Edytuj drużynę
            </h1>
          </div>
        </div>
      </header>

      {/* Baza adresów boisk — osobny ekran kierownika (dolnej nawigacji nie ruszamy). */}
      <Link
        href={`/druzyny/${id}/obiekty`}
        className="mb-4 flex min-h-[44px] items-center gap-3 rounded-2xl border border-line bg-surface-1 px-3 py-2.5 transition-colors hover:bg-surface-2"
      >
        <MapPin className="w-4 h-4 flex-shrink-0 text-ok" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-fg">Obiekty i adresy boisk</span>
          <span className="block text-[11px] leading-snug text-fg-muted">
            Lista miejsc podpowiadana trenerom w formularzu wydarzenia.
          </span>
        </span>
        <ChevronRight className="w-4 h-4 flex-shrink-0 text-fg-muted" />
      </Link>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <EdytujDruzynaForm druzyna={druzyna} />
        <DruzynaMembersManager
          druzynaId={druzyna.id}
          druzynaNazwa={druzyna.nazwa}
          zapraszajacy={zapraszajacy}
          canInviteManagers={userId === druzyna.user_id}
          members={membersDoWidoku}
          invitations={zaproszeniaDoWidoku}
        />
        <div className="xl:col-span-2">
          <DruzynaDangerZone
            druzyna={druzyna}
            liczbaZawodnikow={liczbaZawodnikow ?? 0}
            liczbaTreningow={liczbaTreningow ?? 0}
            czyWlasciciel={userId === druzyna.user_id}
          />
        </div>
      </div>
    </div>
  );
}