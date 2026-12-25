import Link from 'next/link';
import { Bell, KeyRound, Palette, ShieldAlert, User } from 'lucide-react';
import { DeleteAccountButton } from '@/components/DeleteAccountButton';
import { ProfilForm } from '@/components/ProfilForm';
import { PushToggle } from '@/components/PushToggle';
import { ThemeToggle } from '@/components/ThemeToggle';
import { WylogujButton } from '@/components/WylogujButton';
import { daneProfilu } from '@/lib/profil';
import { czyKontoDemo } from '@/lib/demo-guard';
import { WersjaAplikacji } from '@/components/WersjaAplikacji';
import { createClient } from '@/lib/supabase/server';

/**
 * Ustawienia opiekuna — dotąd rodzic nie miał żadnego ekranu konta.
 *
 * Panel trenera (`/ustawienia`) ma inne karty (drużyny, rola, usuwanie
 * zespołów), więc stron nie da się scalić. Wspólne są komponenty: motyw,
 * push, formularz profilu i wylogowanie — te same, co u trenera, żeby jedna
 * poprawka działała w obu panelach.
 *
 * `getUser()` (a nie `getAuthUser()` z JWT) jest tu celowo: formularz pokazuje
 * imię z metadanych, które po zapisie potrafią być nieświeże w tokenie.
 *
 * Imię i nazwisko czytamy przez `daneProfilu()`, a nie wprost z
 * `user_metadata.imie` — konto założone formularzem rejestracji ma w metadanych
 * tylko `full_name`, więc wcześniej oba pola były tu puste.
 */
export default async function RodzicUstawieniaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { imie, nazwisko } = daneProfilu(user?.user_metadata);
  // Ten sam predykat co w akcjach zapisu (`lib/demo-guard.ts`) — karta demo
  // i blokady po stronie serwera nie mogą się rozjechać.
  const isDemo = czyKontoDemo(user);

  return (
    <div className="w-full">
      <header className="mb-5 animate-fadeIn">
        <h1 className="text-2xl font-bold leading-tight text-fg drop-shadow-lg md:text-3xl">
          Ustawienia
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Wygląd, powiadomienia i konto — wszystko w jednym miejscu.
        </p>
      </header>

      <div className="space-y-4">
        {/*
          Profil pierwszy — tak jak u trenera. Rodzic wchodzi w Ustawienia
          najczęściej po to, żeby poprawić imię i nazwisko (wita nim pulpit,
          trafia też do treści powiadomień kadry). Motyw i push są ustawieniem
          urządzenia, więc idą pod spód.
        */}
        <section className="animate-fadeIn rounded-3xl border border-line bg-surface-1/80 p-5 shadow-lg shadow-black/30">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10">
              <User className="h-5 w-5 text-info" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">Twój profil</h2>
              <p className="text-xs text-fg-muted">
                Imię wita Cię na pulpicie — reszta to dane kontaktowe konta.
              </p>
            </div>
          </div>
          <ProfilForm
            initialImie={imie}
            initialNazwisko={nazwisko}
            email={user?.email ?? 'Brak danych'}
          />
        </section>

        <section className="animate-fadeIn rounded-3xl border border-line bg-surface-1/80 p-5 shadow-lg shadow-black/30">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-400/20 bg-purple-500/10">
              <Palette className="h-5 w-5 text-fun" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">Wygląd</h2>
              <p className="text-xs text-fg-muted">
                Jasny motyw jest czytelniejszy w słońcu, ciemny — wieczorem.
              </p>
            </div>
          </div>
          <ThemeToggle />
        </section>

        <section className="animate-fadeIn rounded-3xl border border-line bg-surface-1/80 p-5 shadow-lg shadow-black/30">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-green-400/20 bg-green-500/10">
              <Bell className="h-5 w-5 text-ok" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">Powiadomienia</h2>
              <p className="text-xs text-fg-muted">
                Zmiany planu i przypomnienia o zajęciach — teraz sprawdzisz je testem
              </p>
            </div>
          </div>
          {/*
            Od etapu 1 Web Pusha dla rodzica (2026-12-25) ten sam przełącznik co
            u trenera (`/ustawienia`) — bez blokady roli. Zostaje tylko blokada
            konta demo: jest wspólne dla wszystkich odwiedzających, więc
            subskrypcja na nim zbierałaby cudze zdarzenia na prywatnym telefonie.
            `PushToggle` nie ma własnej ramki ani drugiego tytułu — karta w karcie
            dublowała opis na telefonie.
          */}
          <PushToggle
            blokada={
              isDemo
                ? 'Konto demo jest wspólne — powiadomienia push włączysz na własnym koncie.'
                : undefined
            }
          />
        </section>

        <section className="animate-fadeIn rounded-3xl border border-line bg-surface-1/80 p-5 shadow-lg shadow-black/30">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-yellow-400/20 bg-yellow-500/10">
              <KeyRound className="h-5 w-5 text-warn" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-fg">Hasło</h2>
              <p className="text-xs text-fg-muted">
                Po zmianie hasła sesja na wszystkich urządzeniach zostanie zakończona.
              </p>
            </div>
          </div>
          {/*
            Link, a nie drugi formularz: ekran /auth/update-password już
            waliduje hasło (Zod), zapisuje je i wylogowuje użytkownika.
            Duplikowanie tej logiki w panelu rodzica to dwa miejsca do naprawy.
          */}
          <Link
            href="/auth/update-password"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-overlay-1 px-4 py-2.5 text-xs font-semibold text-fg-soft transition-colors hover:bg-overlay-2 hover:text-fg"
          >
            <KeyRound className="h-4 w-4" />
            Zmień hasło
          </Link>
        </section>

        <section className="animate-fadeIn">
          <WylogujButton isDemo={isDemo} />
        </section>

        {!isDemo ? (
          <section className="animate-fadeIn rounded-3xl border border-red-400/20 bg-red-500/[0.03] p-5">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/20 bg-red-500/10">
                <ShieldAlert className="h-5 w-5 text-danger" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-danger">Strefa niebezpieczna</h2>
                <p className="text-xs text-fg-muted">Operacje nieodwracalne</p>
              </div>
            </div>
            <p className="mb-4 max-w-xl text-sm text-fg-muted">
              Usunięcie konta odetnie Cię od kart zawodników i usunie Twoje konto.
              Kartami dzieci zarządza trener — one zostają w drużynie.
            </p>
            <DeleteAccountButton
              elementy={[
                'Powiązania z kartami zawodników',
                'Dostęp do aplikacji',
                'Ustawienia konta',
              ]}
            />
          </section>
        ) : (
          <section className="animate-fadeIn rounded-3xl border border-orange-400/30 bg-orange-500/10 p-5 text-center">
            <h2 className="mb-1 text-sm font-bold text-warn">Konto Demo</h2>
            <p className="text-xs text-warn-soft">
              Wspólne konto demonstracyjne — nie można go usunąć.
            </p>
          </section>
        )}

        {/* Wersja aplikacji na dole — rodzic zgłaszający problem z push
            czy motywem podaje numer bez szukania go w repozytorium. */}
        <WersjaAplikacji />
      </div>
    </div>
  );
}
