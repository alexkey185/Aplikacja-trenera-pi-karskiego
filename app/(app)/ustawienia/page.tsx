import { TopBar } from '@/components/TopBar';
import { PageHeader } from '@/components/PageHeader';
import Link from 'next/link';
import {
  User,
  ShieldAlert,
  Settings,
  LogOut,
  Palette,
  Bell,
  Building2,
  Check,
  Download,
  HardDrive,
  MessageSquare,
  Phone,
} from 'lucide-react';
import { getDruzyny, getActiveDruzynaIdFast } from '@/lib/druzyny';
import { createClient } from '@/lib/supabase/server';
import { DeleteAccountButton } from '@/components/DeleteAccountButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PushToggle } from '@/components/PushToggle';
import { ProfilForm } from '@/components/ProfilForm';
import { KontaktRodzicomForm } from '@/components/KontaktRodzicomForm';
import { daneProfilu } from '@/lib/profil';
import { czyKontoDemo } from '@/lib/demo-guard';
import { WersjaAplikacji } from '@/components/WersjaAplikacji';
import { wyloguj } from '@/lib/auth-akcje';

export default async function UstawieniaPage() {
  const druzynaId = await getActiveDruzynaIdFast();
  const druzyny = await getDruzyny();
  const activeDruzyna = druzyny.find((druzyna) => druzyna.id === druzynaId);
  
  // UWAGA: tutaj celowo getUser() zamiast getAuthUser() — formularz profilu
  // pokazuje imię/nazwisko z user_metadata, a te w JWT mogą być nieświeże
  // (do 1 h) po zapisaniu zmian. Ta strona nie jest hot-pathem, więc
  // dodatkowy round-trip jest tu akceptowalny.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Imię i nazwisko bierzemy przez `daneProfilu()`: konto założone formularzem
  // rejestracji ma w metadanych tylko `full_name`, więc wcześniej pola stały
  // puste. Nowe konta zapisują już `imie` i `nazwisko` osobno — reszta dostaje
  // je z podziału pełnego imienia.
  const { imie, nazwisko } = daneProfilu(user?.user_metadata);
  // Jedna definicja „kto jest demo” (`lib/demo-guard.ts`) — ten sam warunek
  // sprawdzają akcje zapisu, więc karta i blokady nie mogą się rozjechać.
  const isDemo = czyKontoDemo(user);
  // Dyskretny dostęp do modułu Klubu na telefonie (na desktopie jest w pasku
  // bocznym). Widoczny tylko dla kierownika choćby jednej drużyny.
  const zarzadzaKlubem = druzyny.some((druzyna) => druzyna.rola === 'admin');

  // Zgody RODO mieszkały wyłącznie na `/profil`, do którego nie prowadził żaden
  // link w nawigacji — a `/profil` jest teraz przekierowaniem tutaj. Odczyt
  // jest ten sam co tam (RLS `user_consents` wpuszcza tylko własny wiersz);
  // `null` = konto bez zapisanej zgody (np. założone ręcznie w Supabase).
  const { data: consent } = user
    ? await supabase
        .from('user_consents')
        .select('terms_version, privacy_version, accepted_at')
        .eq('user_id', user.id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="w-full max-w-screen-2xl">
      <header className="mb-4 sm:mb-6">
        <PageHeader
          title="Ustawienia"
          icon={Settings}
          logoUrl={activeDruzyna?.logo_url ?? null}
          actions={
            // Motyw zmienia się tylko tutaj — karta „Wygląd” niżej. W górnym
            // pasku nie ma już ikony motywu, więc nie ma czego wyłączać.
            <TopBar druzyny={druzyny} activeId={druzynaId} />
          }
        />
      </header>

      <div className="max-w-4xl space-y-4 sm:space-y-6">
        {zarzadzaKlubem && (
          <Link
            href="/klub"
            className="flex min-h-12 items-center gap-3 rounded-3xl border border-line bg-surface-1/90 px-4 py-3 transition-colors hover:bg-surface-1 md:hidden"
          >
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-ok/30 bg-ok/15 text-ok">
              <Building2 className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-fg">Panel klubu</span>
              <span className="block text-xs text-fg-muted">
                Przegląd, raporty, herb, okresy wolne i dziennik zmian
              </span>
            </span>
          </Link>
        )}
        {/*
          Profil stoi PIERWSZY: na ten ekran wchodzi się głównie po to, żeby
          poprawić imię i nazwisko (wita nimi pulpit, a powiadomienia push
          pokazują je kadrze). Motyw i push dotyczą urządzenia, nie konta,
          więc schodzą niżej — wcześniej profil był trzecią kartą i na
          telefonie trzeba było przewijać, żeby do niego dotrzeć.
        */}
        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-400/20">
              <User className="w-5 h-5 text-info" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Twój profil</h2>
              <p className="text-xs text-fg-muted">Podstawowe informacje o koncie</p>
            </div>
          </div>

          <ProfilForm
            initialImie={imie}
            initialNazwisko={nazwisko}
            email={user?.email || 'Brak danych'}
            rola={activeDruzyna && activeDruzyna.rola !== 'rodzic' ? activeDruzyna.rola : null}
          />
        </div>

        {/* Karta „Kontakt dla rodziców” — numer telefonu i zgoda na pokazywanie
            go rodzicom (domyślnie WYŁĄCZONA). */}
        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center border border-teal-400/20">
              <Phone className="w-5 h-5 text-ok" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Kontakt dla rodziców</h2>
              <p className="text-xs text-fg-muted">
                Rodzic zobaczy numer na karcie dziecka tylko po Twojej zgodzie
              </p>
            </div>
          </div>

          <KontaktRodzicomForm
            telefon={
              typeof user?.user_metadata?.telefon_kontaktowy === 'string'
                ? user.user_metadata.telefon_kontaktowy
                : ''
            }
            pokazuj={user?.user_metadata?.pokazuj_telefon_rodzicom === true}
          />
        </div>

        {/* Karta motywu — jasny/ciemny/systemowy */}
        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-400/20">
              <Palette className="w-5 h-5 text-fun" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Wygląd</h2>
              <p className="text-xs text-fg-muted">
                Jasny motyw jest czytelniejszy w słońcu, ciemny — wieczorem
              </p>
            </div>
          </div>

          <ThemeToggle />
        </div>

        {/*
          Karta powiadomień push — dotyczy tego urządzenia. `PushToggle` nie ma
          własnej ramki ani nagłówka (dostawał je od siebie i karta w karcie
          dublowała tytuł oraz opis), więc wchodzi tutaj jako treść karty.
        */}
        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center border border-green-400/20">
              <Bell className="w-5 h-5 text-ok" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Powiadomienia</h2>
              <p className="text-xs text-fg-muted">
                Alerty o deklaracjach obecności rodziców, także gdy aplikacja jest zamknięta
              </p>
            </div>
          </div>

          <PushToggle
            blokada={
              isDemo
                ? 'Konto demo jest wspólne — powiadomienia push włączysz na własnym koncie.'
                : undefined
            }
          />
        </div>

        {/*
          Zgody RODO i kopia zapasowa JSON stały dotąd wyłącznie na `/profil`,
          do którego nie prowadził żaden link w nawigacji (`/profil` jest teraz
          przekierowaniem tutaj). Sekcje przeniesione 1:1: ten sam odczyt
          `user_consents`, ten sam `GET /api/export/backup`, ten sam formularz
          opinii — inaczej parent RODO i eksport danych zniknęłyby z aplikacji.
          Logo klubu zostało w `/druzyny/[id]/edytuj` (karta drużyny).
        */}
        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center border border-green-400/20">
              <Check className="w-5 h-5 text-ok" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Zgody i dokumenty</h2>
              <p className="text-xs text-fg-muted">
                Zaakceptowane wersje regulaminu i polityki prywatności
              </p>
            </div>
          </div>

          {consent ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-overlay-1">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-fg">Regulamin</div>
                  <div className="text-[10px] text-fg-muted">
                    Zaakceptowany{' '}
                    {new Intl.DateTimeFormat('pl-PL', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    }).format(new Date(consent.accepted_at))}
                  </div>
                </div>
                <div className="text-[10px] font-bold text-ok bg-green-500/15 border border-green-400/30 px-2 py-0.5 rounded flex items-center gap-1 flex-shrink-0">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />v{consent.terms_version}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-overlay-1">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-fg">Polityka prywatności</div>
                  <div className="text-[10px] text-fg-muted">
                    Zaakceptowana{' '}
                    {new Intl.DateTimeFormat('pl-PL', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    }).format(new Date(consent.accepted_at))}
                  </div>
                </div>
                <div className="text-[10px] font-bold text-ok bg-green-500/15 border border-green-400/30 px-2 py-0.5 rounded flex items-center gap-1 flex-shrink-0">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />v{consent.privacy_version}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-fg-muted py-3 text-center">
              Brak zapisanej zgody. Skontaktuj się z administratorem.
            </div>
          )}
        </div>

        <div className="bg-surface-1/90 border border-surface-2 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-400/20">
              <HardDrive className="w-5 h-5 text-info" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-fg">Dane i prywatność</h2>
              <p className="text-xs text-fg-muted">Kopia zapasowa, eksport danych i zgłoszenia</p>
            </div>
          </div>

          <p className="text-xs text-fg-muted mb-4 leading-relaxed">
            Pobierz kopię zapasową swoich drużyn — wszyscy zawodnicy, treningi i historia
            obecności w jednym pliku JSON. Zapisz na dysku lub w chmurze.
          </p>
          <a
            href="/api/export/backup"
            download
            className="w-full flex items-center justify-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-400/30 hover:border-blue-400/50 text-info-soft font-semibold py-3 rounded-xl text-xs transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            Pobierz kopię zapasową (JSON)
          </a>

          <Link
            href="/profil/pomoc"
            className="mt-3 w-full flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3 rounded-xl text-xs transition-all"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Zgłoś problem / pomysł
          </Link>
        </div>

        <form action={wyloguj}>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-overlay-1 hover:bg-overlay-2 border border-line hover:border-line-strong text-fg-soft hover:text-fg font-semibold py-3.5 rounded-2xl text-sm transition-all"
          >
            <LogOut className="w-4 h-4" />
            {isDemo ? 'Zakończ demo' : 'Wyloguj się'}
          </button>
        </form>

        {!isDemo ? (
          <div className="bg-red-500/[0.03] border border-red-400/20 rounded-3xl p-4 sm:p-6 md:p-8 animate-fadeIn">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-400/20">
                <ShieldAlert className="w-5 h-5 text-danger" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-danger">Strefa niebezpieczna</h2>
                <p className="text-xs text-fg-muted">Operacje nieodwracalne</p>
              </div>
            </div>

            <p className="text-sm text-fg-muted mb-4 sm:mb-6 max-w-xl">
              Usunięcie konta jest nieodwracalne. Wszystkie Twoje drużyny, zawodnicy,
              treningi i historia obecności zostaną trwale usunięte z bazy danych.
            </p>

            <div className="flex justify-start">
              <DeleteAccountButton />
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-orange-400/30 bg-orange-500/10 p-6 text-center">
            <h2 className="mb-2 text-lg font-bold text-warn">Konto Demo</h2>
            <p className="text-sm text-warn-soft">
              To wspólne konto demonstracyjne i nie można go usunąć.
            </p>
          </div>
        )}

        {/* Wersja na samym dole: to ostatnia rzecz, po którą sięga się przy
            zgłoszeniu błędu, a nie informacja na pierwszy ekran. */}
        <WersjaAplikacji />
      </div>
    </div>
  );
}