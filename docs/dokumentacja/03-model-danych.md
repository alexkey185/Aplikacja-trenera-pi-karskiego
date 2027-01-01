# 03 — Model danych

Schemat żyje **wyłącznie** w `supabase/migrations/*.sql`. Aplikacja nie tworzy
tabel z kodu. Typy TypeScript (`lib/supabase/database.types.ts`) są generowane
z żywej bazy i nie wolno ich edytować ręcznie.

## 1. Mapa tabel

```
auth.users
   │ 1
   ├──< druzyny (user_id = właściciel)
   │        │ 1
   │        ├──< zawodnicy ──< zawodnik_opiekunowie >── auth.users (rodzice)
   │        ├──< treningi ──< obecnosc
   │        │        └──< deklaracje_obecnosci
   │        ├──< okresy_wolne
   │        ├──< druzyna_czlonkowie >── auth.users (kadra + rodzice)
   │        └──< druzyna_zaproszenia
   │
   ├──< push_subscriptions
   ├──< user_consents (1:1)
   ├──< zgloszenia (feedback)
   ├──< panel_odczyty
   └──< demo_config (singleton)

public.rate_limits — licznik limitów (bez FK)
public.audit_log — ślad operacji wrażliwych (zapis tylko przez RPC `log_audit`)
public.zgloszenia_nieobecnosci — historia starego flow (aplikacja nie czyta)
```

## 2. Tabele rdzeniowe

### `druzyny`

| Kolumna | Typ | Ograniczenia | Znaczenie |
| --- | --- | --- | --- |
| `id` | uuid | PK, `gen_random_uuid()` | identyfikator drużyny |
| `user_id` | uuid | NOT NULL, FK → `auth.users` ON DELETE CASCADE | właściciel (= kierownik) |
| `nazwa` | text | NOT NULL | nazwa klubu/drużyny |
| `rocznik` | integer | — | rocznik zawodników (np. 2014) |
| `kolor` | text | NOT NULL, default `'green'` | kolor motywu drużyny (`green`, `blue`, `purple`, `orange`, `red`, `yellow`, `pink`, `slate`) |
| `logo_url` | text | — | publiczny URL z bucketu `club-logos` + `?t=` (cache-busting) |
| `created_at` | timestamptz | NOT NULL, default `now()` | — |

### `zawodnicy`

| Kolumna | Typ | Ograniczenia | Znaczenie |
| --- | --- | --- | --- |
| `id` | bigint | PK, identity | identyfikator zawodnika |
| `druzyna_id` | uuid | NOT NULL, FK → `druzyny` CASCADE | przynależność do drużyny |
| `imie`, `nazwisko` | text | NOT NULL | 2–50 znaków (walidacja Zod) |
| `rocznik` | integer | — | rok urodzenia 1900–2100 |
| `pozycja` | text | — | `Bramkarz`, `Obrońca`, `Pomocnik`, `Napastnik` (słownik w `lib/schemas.ts`) |
| `numer` | integer | UNIQUE `(druzyna_id, numer)` (deferrable) | numer na koszulce 1–99 |
| `kontakt_rodzica` | text | — | kontakt do rodzica wpisywany przy zawodniku (max 20 znaków) |
| `notatki` | text | — | do 2000 znaków |
| `has_consent` | boolean | NOT NULL, default `false` | znacznik zgody (dodany w `20261204152000`) |
| `created_at` | timestamptz | default `now()` | — |
| `user_id` | uuid | FK → `auth.users` CASCADE | kto dodał (historyczne) |

### `treningi`

| Kolumna | Typ | Ograniczenia | Znaczenie |
| --- | --- | --- | --- |
| `id` | bigint | PK, identity | identyfikator wydarzenia |
| `druzyna_id` | uuid | NOT NULL, FK → `druzyny` CASCADE | właściciel wydarzenia |
| `data` | date | NOT NULL | dzień wydarzenia (`YYYY-MM-DD`) |
| `godzina` | text | NOT NULL | godzina `HH:MM` — **tekst, nie `time`** |
| `typ` | text | NOT NULL, default `'trening'` | `trening`, `mecz`, `sparing`, `turniej` (walidacja w Zod, brak CHECK w bazie) |
| `miejsce` | text | — | boisko/adres |
| `przeciwnik` | text | — | rywal dla meczu/sparingu |
| `notatki` | text | — | plan zajęć, uwagi |
| `cykl_id` | uuid | — | wspólny identyfikator serii; `NULL` = jednorazowe |
| `is_home` | boolean | — | gospodarz? (`NULL` traktowane jak `true`) |
| `wynik_gospodarzy`, `wynik_gosci` | integer | — | wynik meczu w kolejności gospodarz–gość |
| `czas_trwania_min` | integer | `CHECK` 1–480 lub `NULL` (dodany w `20270101120000`) | opcjonalny czas trwania w minutach; `NULL` = brak. Z liczby minut (a nie z godziny końca) `lib/przedzial-godzin.ts` liczy przedział u rodzica: `17:00–18:30` |
| `created_at` | timestamptz | default `now()` | — |

### `obecnosc`

| Kolumna | Typ | Ograniczenia | Znaczenie |
| --- | --- | --- | --- |
| `id` | bigint | PK, identity | — |
| `trening_id` | bigint | NOT NULL, FK → `treningi` CASCADE | wydarzenie |
| `zawodnik_id` | bigint | NOT NULL, FK → `zawodnicy` CASCADE | zawodnik |
| `status` | text | NOT NULL, default `'obecny'`, CHECK | `obecny`, `nieobecny`, `spozniony`, `usprawiedliwiony` |
| `created_at` | timestamptz | default `now()` | — |
| `updated_at` | timestamptz | NOT NULL, default `now()`, trigger `obecnosc_znacznik_zapisu` | czas ostatniego zapisu trenera (także z RPC) |

Unikalność `(trening_id, zawodnik_id)` → zapis obecności jest idempotentny
(UPSERT po stronie RPC).

> **Uwaga:** UI zna tylko dwa stany. `lib/statusy-obecnosci.ts` sprowadza
> `spozniony` → `obecny`, a `usprawiedliwiony` → `nieobecny`, żeby historia
> i statystyki nie rozjeżdżały się między ekranami.

> **Kolejność zapisu:** widoczny status to **ostatni zapis** — na liście
> obecności trenera, w pigułce frekwencji, w kalendarzu rodzica i na obu
> ekranach rodzica (podświetlony przycisk `ObecnoscSzybka` + plakietka
> w „Twoich deklaracjach obecności”). `ostatniZapis()` (`lib/deklaracje.ts`)
> porównuje `obecnosc.updated_at` z `deklaracje_obecnosci.updated_at`. Brak
> któregoś znacznika (baza sprzed migracji `20261210120000`, ręczny wpis) albo
> remis rozstrzyga na rzecz trenera. Kolumna `created_at` nie wystarczała: RPC
> `zapisz_obecnosc` robi `ON CONFLICT DO UPDATE`, więc po drugim tapnięciu
> wiersz nadal wyglądał na pierwszy zapis — dlatego `updated_at` ustawia
> trigger przy każdym UPDATE.

### `deklaracje_obecnosci`

Jeden wiersz na parę **wydarzenie + zawodnik**. To źródło prawdy dla panelu
rodzica i liczników trenera.

| Kolumna | Typ | Ograniczenia | Znaczenie |
| --- | --- | --- | --- |
| `id` | uuid | PK | — |
| `trening_id` | bigint | NOT NULL, FK → `treningi` CASCADE | wydarzenie |
| `zawodnik_id` | bigint | NOT NULL, FK → `zawodnicy` CASCADE | dziecko |
| `zglaszajacy_id` | uuid | NOT NULL, FK → `auth.users` CASCADE | rodzic, który odpowiedział |
| `status` | text | NOT NULL, CHECK `('obecny','nieobecny')` | deklaracja |
| `powod` | text | CHECK `NULL` lub `('choroba','wyjazd','sprawy_rodzinne','inne')` | opcjonalny; sens ma tylko przy nieobecności (walidacja w akcji `powodNieobecnosci`), a przy nieobecności trafia do wiersza listy obecności trenera („Nieobecny · Choroba” — `etykietaPowoduNieobecnosci`) |
| `created_at`, `updated_at` | timestamptz | NOT NULL, default `now()` | `updated_at` służy do okna deduplikacji powiadomień push i rozstrzyga z `obecnosc.updated_at`, kto zapisał ostatni (widoczny status) |
| — | — | UNIQUE `(trening_id, zawodnik_id)` | zmiana zdania = UPDATE |

Semantyka: „obecny” drugi raz = DELETE (powrót do stanu neutralnego);
„nieobecny” ma osobne „Wyczyść”. Powód nie jest wymagany — rodzic przełącza
„Obecny” ↔ „Nieobecny” jednym kliknięciem, a powód dobiera później (albo nigdy;
trener widzi wtedy nieobecność bez powodu). Powód idzie jednak dalej: przy
widocznej nieobecności stoi w wierszu listy obecności trenera
(„Nieobecny · Choroba”) i w panelu rodzica („Nieobecność zgłoszona · Choroba”),
bez plakietki „od rodzica” — trener ma wiedzieć, dlaczego dziecka nie ma, ale
nie ma z tego robić decyzji. Gdy trener poprawi zgłoszenie na „obecny” (dziecko
przyszło), powód znika u obu stron — wiersz w bazie zostaje, więc po cofnięciu
wpisu trenera wraca razem ze zgłoszeniem. Zmiana deklaracji jest
możliwa tylko **przed**
godziną rozpoczęcia zajęć.

### `okresy_wolne`

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | uuid | PK |
| `druzyna_id` | uuid | NOT NULL, FK → `druzyny` CASCADE |
| `nazwa` | text | NOT NULL, 1–80 znaków |
| `od` | date | NOT NULL |
| `do_dnia` | date | NOT NULL, CHECK `do_dnia >= od` — kolumna nie nazywa się `do`, bo to słowo kluczowe SQL |
| `created_at` | timestamptz | default `now()` |

Okresy trwają max rok (walidacja w akcji). Kalendarz maluje je na pomarańczowo,
a statystyki nie traktują tych dni jako „brakujących treningów”.

> **Przerwa dla kilku drużyn = kilka wierszy.** `druzyna_id` jest `NOT NULL`
> i RLS pilnuje dostępu per drużyna, więc „wszystkie drużyny” to u nas po jednym
> wierszu z tą samą nazwą i zakresem. `grupujOkresy()` (`lib/okresy-wolne.ts`)
> skleja je na liście panelu w jedną pozycję, `etykietaDruzyn()` podpisuje
> „Wszystkie drużyny” albo nazwy, a usuwanie kasuje całą grupę. Kalendarz
> filtruje przerwy po drużynie z przełącznika w nagłówku.

## 3. Ludzie, role i zaproszenia

### `druzyna_czlonkowie`

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | uuid | PK |
| `druzyna_id` | uuid | FK → `druzyny` CASCADE |
| `user_id` | uuid | FK → `auth.users` CASCADE |
| `rola` | text | default `'trener'`, CHECK `('admin','trener','rodzic')` |
| `email` | text | opcjonalny, kopiowany przy zaproszeniu (kontakt do trenera) |
| `created_at` | timestamptz | NOT NULL |
| — | — | UNIQUE `(druzyna_id, user_id)` — nazwa `druzyna_czlonkowie_team_user_key` |

Właściciel drużyny **nie ma** tu wiersza — jego rola wynika z `druzyny.user_id`.

### `zawodnik_opiekunowie`

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | uuid | PK |
| `zawodnik_id` | bigint | NOT NULL, FK → `zawodnicy` CASCADE |
| `user_id` | uuid | NOT NULL, FK → `auth.users` CASCADE |
| `created_at` | timestamptz | default `now()` |
| — | — | UNIQUE `(zawodnik_id, user_id)` |

Wiersze powstają **wyłącznie** przez `accept_team_invite()` (`SECURITY DEFINER`).
Nie ma polityki INSERT — bezpośredni insert jest niemożliwy.

### `druzyna_zaproszenia`

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | uuid | PK |
| `druzyna_id` | uuid | NOT NULL, FK CASCADE |
| `email` | text | NULL dozwolone, `lower(email)` (CHECK); `NULL` = zaproszenie „na numer” |
| `telefon` | text | NULL, 9–15 cyfr (CHECK); E.164 bez „+”, jak `normalizujNumer()` |
| `token_hash` | text | NOT NULL, UNIQUE, format 64 hex |
| `rola` | text | CHECK `('admin','trener','rodzic')` |
| `zawodnik_id` | bigint | FK → `zawodnicy` CASCADE; wymagany **tylko** dla roli `rodzic` (CHECK równoważności) |
| `invited_by` | uuid | FK → `auth.users` SET NULL |
| `expires_at` | timestamptz | NOT NULL (7 dni) |
| `accepted_at`, `revoked_at` | timestamptz | NULL = aktywne |
| `created_at` | timestamptz | default `now()` |

Token jest losowy (32 bajty hex) i trzymany w bazie wyłącznie jako SHA-256.

Wymagane jest **przynajmniej jedno** z pól `email` / `telefon`
(CHECK `druzyna_zaproszenia_kontakt_check`): zaproszenie musi mieć czym
zweryfikować przyjmującego albo czym je dostarczyć. Zaproszenie do kadry
(`admin`/`trener`) zawsze ma e-mail; `telefon` powstaje tylko dla roli `rodzic`
— wtedy uprawnia sam token (magic link), a nie adres logowania.

### `zgloszenia_nieobecnosci` (historia)

Tabela po starym flow „zgłoszenie → decyzja trenera”: `zawodnik_id`, `trening_id`,
`zglaszajacy_id`, `data_od`, `data_do`, `powod`, `komentarz`, `status`
(`zgloszone`/`zaakceptowane`/`odrzucone`), `rozpatrzyl_id`, `rozpatrzono_at`.
**Aplikacja jej nie czyta ani nie zapisuje** — została jako historia danych.

## 4. Powiadomienia, zgody i eksploatacja

### `push_subscriptions`

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | bigserial | PK |
| `user_id` | uuid | NOT NULL, FK → `auth.users` CASCADE |
| `endpoint` | text | NOT NULL, UNIQUE globalnie |
| `p256dh`, `auth` | text | NOT NULL — klucze subskrypcji |
| `user_agent` | text | do 300 znaków (diagnostyka) |
| `created_at` | timestamptz | default `now()` |
| `last_used_at` | timestamptz | aktualizowane po udanej wysyłce |

Zgoda jest **na urządzenie**, nie na konto. Martwe endpointy (404/410) są
usuwane automatycznie.

### `panel_odczyty`

Znacznik ostatniego otwarcia panelu (`user_id`, `rodzic_panel_at`, `trener_panel_at`).
Tabela istnieje, ale w obecnym kodzie **nie ma żadnego odczytu** — patrz
[09 — Znane rozbieżności](09-znane-rozbieznosci.md).

### `user_consents`

`user_id` (PK, FK → `auth.users`), `terms_version`, `privacy_version`,
`accepted_at`, `user_agent`, `created_at`. Wersje stałe: `1.0`
(`lib/consents.ts`). Wpis powstaje przy rejestracji lub po OAuth/OTP.

### `zgloszenia`

Feedback z `/profil/pomoc`: `user_id`, `user_email`, `typ`
(`blad`/`pomysl`/`pytanie`/`inne`), `temat`, `opis`, `status`
(`nowe`/`w_toku`/`rozwiazane`/`odrzucone`), `page_url`, `user_agent`, `created_at`.

### `rate_limits`

`identifier`, `action`, `count`, `window_start`; PK `(identifier, action)`.
Zapisuje je wyłącznie funkcja `check_rate_limit`.

### `demo_config`

Singleton (`singleton boolean PK CHECK (singleton)`) wskazujący `user_id`
konta demo. `reset_demo_data()` odtwarza fikcyjną drużynę i zawodników.

### `audit_log`

Ślad operacji wrażliwych (RODO-03). Na produkcji tabela istnieje od wcześniej,
ale do repo trafiła dopiero w `20261208120000` (typy w `database.types.ts`
zawierają ją od zawsze). Kolumny:
`id` (identity), `user_id` (kto wykonał, z `auth.uid()`), `action`
(np. `move_trening`), `entity_type`, `entity_id` (text, bo dotyczy różnych
tabel), `details` (jsonb), `ip`, `user_agent` (RPC wypełnia `user_agent`
z nagłówka żądania, `ip` zostaje puste — typ kolumny na produkcji bywa
`inet`), `created_at`. Indeksy: `created_at DESC` oraz
`(entity_type, entity_id)`.

RLS jest włączone, ale **nie ma żadnej polityki** — tabeli nie czyta
`anon` ani `authenticated`; zapisuje wyłącznie `SECURITY DEFINER` funkcja
`log_audit`, a podgląd ma `service_role` (SQL/Studio).

## 5. RLS — kto co widzi

Wszystkie tabele aplikacyjne mają `ENABLE ROW LEVEL SECURITY`. Skrót polityk
(nazwy z migracji):

| Tabela | Polityki | Efekt |
| --- | --- | --- |
| `druzyny` | `teams_select_member`, `teams_select_owner`, `teams_insert_owner`, `teams_update_admin`, `teams_delete_owner`, `teams_select_parent` | właściciel ma pełny dostęp (SELECT także dla `INSERT ... RETURNING`); członek widzi drużynę; admin edytuje; **usuwa tylko właściciel** (`20261220120000`); rodzic widzi drużynę dzieci |
| `zawodnicy` | `trener_*` (baseline), `players_*_member`, `players_select_parent` | kadra CRUD w swoich drużynach; rodzic tylko własne dzieci |
| `treningi` | `trener_*`, `training_*_member`, `training_select_parent` | kadra CRUD; rodzic tylko odczyt wydarzeń drużyn dzieci |
| `obecnosc` | `Trener *`, `attendance_*_member`, `attendance_select_parent` | kadra CRUD; rodzic tylko odczyt frekwencji własnych dzieci |
| `druzyna_czlonkowie` | `team_members_select_self_or_admin`, `team_members_delete_admin` | widzisz swój wiersz lub jesteś kierownikiem; trenera usuwa kierownik, kierownika tylko właściciel |
| `druzyna_zaproszenia` | `team_invites_select/insert/update/delete_admin` | tylko kadra zarządzająca; kierownik nie rusza zaproszeń kierownika |
| `zawodnik_opiekunowie` | `player_guardians_select`, `player_guardians_delete` | rodzic widzi swoje powiązania, kadra widzi powiązania swoich zawodników; INSERT tylko przez RPC |
| `deklaracje_obecnosci` | `deklaracje_select`, `deklaracje_insert/update/delete_parent` | rodzic zarządza deklaracjami własnych dzieci; kadra tylko czyta |
| `okresy_wolne` | `okresy_wolne_select_member`, `*_insert/update/delete_coach` | kadra CRUD, rodzic odczyt |
| `push_subscriptions` | `push_subscriptions_*_own` | wyłącznie własne wiersze; wysyłka czyta `service_role` |
| `user_consents` | `consents_insert_own`, `consents_select_own` | własna zgoda |
| `zgloszenia` | `User dodaje zgloszenia`, `User widzi swoje zgloszenia` | własny feedback |
| `zgloszenia_nieobecnosci` | `absence_reports_*` | historia; rodzic własne dzieci, kadra swoich zawodników |
| `panel_odczyty` | `panel_odczyty_*_own` | własne znaczniki |
| `demo_config` | brak polityk dla `authenticated` | tylko `service_role` |
| `audit_log` | brak polityk dla `authenticated` | tylko `log_audit` (`SECURITY DEFINER`) i `service_role` |
| `rate_limits` | brak polityk | tylko funkcja `SECURITY DEFINER` |

Pomocnicze funkcje używane w politykach:

```sql
team_role_is_member(team_id uuid)      -- właściciel lub członek kadry
team_role_is_manager(team_id uuid)     -- właściciel lub rola 'admin'
is_parent_of(zawodnik_id bigint)       -- wpis w zawodnik_opiekunowie
parent_has_team(team_id uuid)          -- członkostwo 'rodzic' w drużynie
is_player_team_coach(zawodnik_id)      -- kadra drużyny zawodnika
player_belongs_to_team(zawodnik_id, team_id)
player_in_event_team(zawodnik_id, trening_id)
```

## 6. Funkcje RPC i triggery

| Funkcja | Sygnatura | Rola |
| --- | --- | --- |
| `check_rate_limit` | `(text, text, int, int) → jsonb` | okno licznikowe; `SECURITY DEFINER` |
| `get_frekwencja_zawodnikow` | `(uuid) → table(zawodnik_id, obecni, total)` | frekwencja kadry; od `20261207170000` liczy tylko treningi `data <= CURRENT_DATE` |
| `get_miesiace_druzyny` | `(uuid) → table(miesiac)` | lista miesięcy do dropdownu statystyk |
| `get_statystyki_druzyny` | `(uuid, date, date, int) → jsonb` | statystyki, ranking, wykres; tylko odbyte treningi |
| `get_treningi_z_frekwencja` | `(uuid[], date, date) → table(...)` | wydarzenia z licznikami `obecni`/`nieobecni`; zasila pulpit |
| `get_zawodnicy_counts` | `() → table(druzyna_id, cnt)` | liczniki kadry (starsze, nieużywane) |
| `log_audit` | `(text, text, text, jsonb) → void` | zapis do `audit_log`; `SECURITY DEFINER` |
| `zapisz_obecnosc` | `(bigint, jsonb) → void` | kontrakt UI: walidacja wpisów + delegacja do `zapisz_obecnosc_bezpiecznie` |
| `zapisz_obecnosc_bezpiecznie` | `(bigint, jsonb) → void` | właściwy UPSERT obecności (sprawdza członkostwo w drużynie) |
| `accept_team_invite` | `(text) → uuid` | przyjęcie zaproszenia, tworzy członkostwo i opiekę; `SECURITY DEFINER` |
| `get_active_team_invite` | `(text) → table(...)` | podgląd zaproszenia po hashu (nazwa drużyny, e-mail) |
| `reset_demo_data` | `() → void` | odtworzenie fikcyjnych danych demo; tylko `service_role` |
| `set_user_id` | trigger | uzupełnia `user_id` przy INSERT |
| `prevent_team_owner_change` | trigger | blokuje zmianę właściciela drużyny; przepuszcza wyłącznie RPC `transfer_team_ownership` (lokalny parametr `app.owner_transfer`) |
| `transfer_team_ownership` | `(uuid, uuid) → void` | przekazanie własności drużyny przez obecnego właściciela aktywnemu kierownikowi (`admin`); w jednej transakcji zmienia `druzyny.user_id`, przepisuje sztab i zapisuje wpis w `audit_log`; `SECURITY DEFINER`, `search_path = ''` |
| `get_club_audit_log` | `(uuid[], int) → table(...)` | dziennik zmian klubu — zwraca wpisy `audit_log` tylko dla drużyn, w których `team_role_is_manager` jest prawdziwe (filtr po `details->>'druzyna_id'`); `SECURITY DEFINER`, `search_path = ''` |

`is_team_member(uuid)` i `is_team_admin(uuid)` są w typach, bo istnieją
w produkcyjnej bazie, ale **żadna migracja ich nie tworzy i nikt ich nie woła**
(role liczą `team_role_is_member` i `team_role_is_manager`). To pozostałość
startera Supabase — nie odtwarzamy jej; po `db reset` po prostu ich nie będzie.

## 7. Migracje

| Plik | Rola |
| --- | --- |
| `20261026110026_init_schema.sql` | baseline: 7 tabel, 20 polityk RLS, 24 indeksy, funkcje statystyk |
| `20261026191549_storage_policies.sql` | polityki bucketu `club-logos` (idempotentne) |
| `20261204152000_team_roles_invites_demo.sql` | role w drużynie, zaproszenia, `is_home`/wyniki, `has_consent`, demo |
| `20261204205400_team_manager_invites.sql` | doprecyzowanie uprawnień kierowników |
| `20261206120000_parent_module.sql` | moduł rodzica: opiekunowie, zgłoszenia, rola `rodzic`, wąskie polityki `*_parent` |
| `20261206140000_accept_invite_bez_nazw_constraintow.sql` | `ON CONFLICT (kolumny)` w `accept_team_invite` (naprawa `42704`) |
| `20261206180000_powiadomienia.sql` | `push_subscriptions`, `panel_odczyty` |
| `20261207120000_deklaracje_obecnosci.sql` | `deklaracje_obecnosci` + `player_in_event_team` + RLS |
| `20261207160000_okresy_wolne.sql` | `okresy_wolne` + RLS |
| `20261207170000_statystyki_tylko_odbyte.sql` | statystyki liczą tylko odbyte treningi |
| `20261208120000_brakujace_rpc.sql` | `audit_log`, `log_audit`, `zapisz_obecnosc`, `get_treningi_z_frekwencja` — domknięcie kontraktu z `database.types.ts` |
| `20261208180000_utwardzenie_rpc.sql` | utwardzenie produkcji: `search_path = ''` + `EXECUTE` tylko dla `authenticated`, jawne RLS na `audit_log` |
| `20261208200000_zaproszenia_numer_jako_kanal.sql` | zaproszenie „na numer”: `email` NULL-owalny + `telefon`, `accept_team_invite` porównuje e-mail tylko gdy jest |
| `20261210120000_obecnosc_updated_at.sql` | `obecnosc.updated_at` + trigger `obecnosc_znacznik_zapisu` — „ostatni zapis wygrywa” (backfill z `created_at`) |
| `20261213120000_druzyny_select_owner.sql` | `teams_select_owner` na `druzyny` — naprawa `42501` przy `INSERT ... RETURNING`; trigger `set_user_id` na `druzyny` |
| `20270101120000_treningi_czas_trwania.sql` | `treningi.czas_trwania_min` (opcjonalny czas trwania, `CHECK` 1–480) + `NOTIFY pgrst, 'reload schema'`; zero zmian w RPC |

Zasady (skrót z [`supabase/README.md`](../../supabase/README.md)):

- pisz **idempotentnie** (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, `CREATE OR REPLACE`);
- uprawnienia zmieniaj politykami RLS, nie `GRANT`-ami „na skrót”;
- **nie edytuj** plików już zaaplikowanych na produkcji — dodawaj nowe;
- w nowym kodzie `ON CONFLICT (kolumny)`, nigdy `ON CONFLICT ON CONSTRAINT nazwa`;
- nie wklejaj dumpów schematów platformowych (`storage`, `auth`, `realtime`).

## 8. Typy bazy

```bash
npm run types:db     # supabase gen types → lib/supabase/database.types.ts (commit)
npm run types:check  # porównanie z żywym schematem (CI; bez bazy exit 0)
```

- Plik jest **generowany** — nagłówek dokleja `scripts/db-types.mjs`, ręczna
  edycja zostanie nadpisana i wywali bramkę.
- Wiersze bierz jako `Database['public']['Tables'][…]['Row']`, zamiast
  `as unknown as Wiersz[]`. Wtedy brak kolumny to błąd `tsc`, nie wyjątek
  w produkcji.
- Po każdej migracji: `db push` → `types:db` → commit **razem** z kodem.

## 9. Obiekty sportowe (`public.obiekty`) i `treningi.obiekt_id`

Migracja `supabase/migrations/20270101140000_obiekty.sql` (idempotentna).

- `public.obiekty`: `id`, `druzyna_id` (`ON DELETE CASCADE`), `nazwa`
  (2–80 znaków), `adres` (≤200), `maps_url` (≤500, wyłącznie `https://`),
  `notatki` (≤500), `czy_domowy`, `created_at`, `updated_at` (trigger
  `obiekty_znacznik_zapisu`).
- Unikalność: `obiekty_druzyna_nazwa_unique_idx` na
  `(druzyna_id, lower(trim(nazwa)))` — „Orlik” i „ orlik ” to ten sam obiekt
  (konflikt `23505` tłumaczy `lib/obiekty-akcje.ts`).
- RLS: `SELECT` = `team_role_is_member(druzyna_id) OR parent_has_team(druzyna_id)`
  (kadra **oraz** rodzic — `team_role_is_member` nie obejmuje roli `rodzic`);
  `INSERT`/`UPDATE`/`DELETE` = wyłącznie `team_role_is_manager(druzyna_id)`
  (właściciel drużyny albo rola `admin`; `trener` i `rodzic` tylko czytają).
- `treningi.obiekt_id uuid NULL REFERENCES public.obiekty(id) ON DELETE SET NULL`
  + częściowy indeks `treningi_obiekt_id_idx`. `treningi.miejsce` zostaje bez
  zmian (żadnego backfillu) — po usunięciu obiektu historyczne wydarzenia
  zachowują zapisany tekst.
- Trigger `treningi_obiekt_spojnosc` (`BEFORE INSERT OR UPDATE OF obiekt_id,
  druzyna_id`): obiekt musi należeć do drużyny wydarzenia, inaczej wyjątek
  (druga linia obrony obok RLS, działa też dla `service_role`).
- `reset_demo_data()` nie dotyka `public.obiekty` (kasuje `druzyny` demo
  z kaskadą, więc obiekty demo znikają razem z drużyną). Kopia JSON
  (`app/api/export/backup/route.ts`) nie uwzględnia jeszcze `obiekty` —
  do dopisania razem z `ogloszenia`.

