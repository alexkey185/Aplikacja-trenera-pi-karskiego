# Migracje bazy (Supabase)

Folder `migrations/` to **jedyne** źródło prawdy o schemacie. Aplikacja nie
tworzy tabel „z kodu", a zmiany w bazie robi się plikami SQL — inaczej nowy
środowisko (lokalne, preview, nowy projekt Supabase) nie da się odtworzyć.

## Co jest w środku

| Plik | Rola |
| --- | --- |
| `20261026110026_init_schema.sql` | **Baseline** — pełny schemat `public` z produkcyjnego `pg_dump` (7 tabel, 20 polityk RLS, 24 indeksy, bez danych). |
| `20261026191549_storage_policies.sql` | Polityki Storage dla bucketu `club-logos` (idempotentne, `DROP POLICY IF EXISTS` przed `CREATE`). |
| `20261204152000_team_roles_invites_demo.sql` | Role w drużynie, zaproszenia, dane demo. |
| `20261204205400_team_manager_invites.sql` | Doprecyzowanie uprawnień managerów. |
| `20261206120000_parent_module.sql` | Moduł rodzica (F0): `zawodnik_opiekunowie`, `zgloszenia_nieobecnosci`, rola `rodzic` w zaproszeniach, funkcje `is_parent_of` / `parent_has_team` / `is_player_team_coach` i wąskie polityki `*_parent` (rodzic widzi tylko swoje dzieci). |
| `20261206140000_accept_invite_bez_nazw_constraintow.sql` | `accept_team_invite` z `ON CONFLICT (kolumny)` zamiast `ON CONFLICT ON CONSTRAINT nazwa`. Naprawia `42704` („Połącz z kontem dziecka” nie działało), gdy unikalność istnieje pod nazwą domyślną `druzyna_czlonkowie_druzyna_id_user_id_key`. |
| `20261206180000_powiadomienia.sql` | Powiadomienia: `push_subscriptions` (subskrypcje web push, RLS „tylko własne”) i `panel_odczyty` (znacznik ostatniego otwarcia panelu — historycznie podstawa plakietki „nowe decyzje”). |
| `20261207120000_deklaracje_obecnosci.sql` | Deklaracje obecności (`obecny` / `nieobecny` + powód): tabela `deklaracje_obecnosci` z unikalnością `(trening_id, zawodnik_id)`, funkcja `player_in_event_team` i polityki RLS — rodzic zarządza deklaracjami własnych dzieci, kadra tylko je czyta. Zastępuje flow „zgłoszenie → decyzja trenera”; tabela `zgloszenia_nieobecnosci` zostaje jako historia. |
| `20261207160000_okresy_wolne.sql` | Okresy wolne trenera (`okresy_wolne`: `od` / `do_dnia`, nazwa, opcjonalny `cykl_id`) + polityki RLS: kadra drużyny CRUD, rodzic tylko odczyt. Kolumna `do` nie mogła się nazywać `do`, bo to słowo kluczowe SQL — stąd `do_dnia`. |
| `20261207170000_statystyki_tylko_odbyte.sql` | `get_statystyki_druzyny` i `get_frekwencja_zawodnikow` liczą wyłącznie treningi z `data <= CURRENT_DATE`. Wcześniej przyszłe wpisy `obecnosc` (m.in. z historii „zgłoszenie → decyzja”) wchodziły do mianownika i zaniżały frekwencję. |
| `20261208120000_brakujace_rpc.sql` | Domknięcie kontraktu z `lib/supabase/database.types.ts`: tabela `audit_log` (+ `log_audit`, `SECURITY DEFINER`), `zapisz_obecnosc(bigint, jsonb)` (`INSERT … ON CONFLICT` na `(trening_id, zawodnik_id)`, `INVOKER`, bez własnej walidacji — zapis ogranicza RLS tabeli `obecnosc`) i `get_treningi_z_frekwencja(uuid[], date, date)` (wydarzenia z licznikami `obecni` / `nieobecni`). Wcześniej te RPC istniały tylko w produkcyjnej bazie, więc `db reset` dawał aplikację bez zapisu obecności i bez pulpitu. |
| `20261208180000_utwardzenie_rpc.sql` | Utwardzenie funkcji **na produkcji** (aplikacja idzie publicznie): `SET search_path = ''` dla `log_audit`, `zapisz_obecnosc`, `get_treningi_z_frekwencja` i triggera `set_user_id`; `EXECUTE` tylko dla `authenticated` (odbiór grantu `PUBLIC`/`anon`); jawny `ENABLE ROW LEVEL SECURITY` + `REVOKE` na `audit_log`. Ciała funkcji bez zmian (1:1 z produkcją) — różnią się wyłącznie ACL i `search_path`. Bez tego `anon` mógł wołać `log_audit` przez PostgREST i dopisywać wpisy do dziennika audytu z `user_id = NULL`. |
| `20261208200000_zaproszenia_numer_jako_kanal.sql` | Zaproszenie dla rodzica bez adresu e-mail: `druzyna_zaproszenia.email` może być `NULL`, dochodzi `telefon` (E.164 bez „+”, CHECK 9–15 cyfr) i CHECK „e-mail **albo** telefon”; `get_active_team_invite` zwraca `telefon`; `accept_team_invite` porównuje e-mail tylko wtedy, gdy zaproszenie go ma — przy zaproszeniu „na numer” autoryzuje sam token (magic link), a adres z konta nadal trafia do `druzyna_czlonkowie.email`. |
| `20261220120000_klub_kierownika.sql` | Moduł Klubu (Kierownik / Właściciel): RPC `transfer_team_ownership` (przekazanie własności w jednej transakcji, trigger `prevent_team_owner_change` przepuszcza ją przez lokalny parametr `app.owner_transfer`), RPC `get_club_audit_log` (odczyt `audit_log` tylko dla zarządzanych drużyn, filtr po `details->>'druzyna_id'`), zawężenie polityki DELETE na `druzyny` do `teams_delete_owner` (`user_id = auth.uid()`). Obie funkcje `SECURITY DEFINER`, `search_path = ''`, `EXECUTE` tylko dla `authenticated`. |
| `20261229120000_statystyki_filtr_typu.sql` | Statystyki: filtr rodzaju zajęć. `get_statystyki_druzyny` dostaje opcjonalny `p_typ text` (`NULL`/`'all'` = wszystkie typy, `'trening'`, `'trening_motoryczny'`, nieznana wartość → `RAISE EXCEPTION`), a w `stats` dochodzą pola `treningi_zwykle` i `treningi_motoryczne`. Funkcja przechodzi z `LANGUAGE sql` na `plpgsql`, dostaje `SET search_path = ''` i jawne granty. Stara 4-argumentowa sygnatura jest jawnie usuwana (`DROP FUNCTION`), a nowa ma `DEFAULT NULL` — bez tego PostgREST miałby dwie wersje i zwracał `PGRST203`. `treningi.typ` bez zmian: w schemacie nie ma na niej `CHECK`, więc wartości pilnuje Zod. |
| `20261231120000_sprint_b_push_rodzic_odwolane.sql` | Sprint B, części 2–3 — dwie rzeczy w jednym pliku, bo obie dotyczą `public.treningi`: (1) status „odwołane” (`odwolany`, `odwolany_at`, `powod_odwolania`), (2) znacznik `przypomnienie_wyslane_at` dla idempotencji crona `/api/cron/przypomnienia`. `get_statystyki_druzyny` i `get_frekwencja_zawodnikow` pomijają odwołane wydarzenia, a `get_treningi_z_frekwencja` zwraca `odwolany` i `powod_odwolania`, ale wierszy nie ukrywa (kalendarz i panel rodzica mają pokazać przekreślone zajęcia). Zmiana typu zwracanego wymaga `DROP` + `CREATE` z grantami i `NOTIFY pgrst, 'reload schema'`. |
| `20270101120000_treningi_czas_trwania.sql` | Opcjonalny czas trwania wydarzenia: `treningi.czas_trwania_min integer` (`NULL` = brak), `CHECK` 1–480 min w nazwanym ograniczeniu `treningi_czas_trwania_min_check` (dodawanym przez `DO $$ … pg_constraint`, więc ponowne uruchomienie nic nie psuje), komentarz kolumny i `NOTIFY pgrst, 'reload schema'` (bez tego `select('…, czas_trwania_min')` mógłby wrócić `PGRST204`). **Zero zmian w RPC** — `get_treningi_z_frekwencja` zostaje nietknięta, a pulpit trenera nadal pokazuje samą godzinę startu. Dozwolone wartości w UI to 60 / 75 / 90 min (`lib/schemas.ts`), zakres 1–480 w bazie zostawia miejsce na przyszłe „45 min” bez migracji. |

**Stan na 2027-01-01 (repo ↔ produkcja): 21/21 — wdrożone.** `20270101120000_treningi_czas_trwania.sql`
wypchnięto przez `npx supabase db push --linked` (CLI: `Applying migration…`),
a `npx supabase migration list --linked` pokazuje 21 par local/remote bez luk
(trzy ostatnie: `20261229120000`, `20261231120000`, `20270101120000`), a
`npm run check:migrations:drift` kończy się `📁 Migracje w repo: 21` /
`🗄️  Migracje w bazie: 21` / `✅ Historia migracji zgodna z repozytorium`.
`lib/supabase/database.types.ts` zna już efekty migracji (`p_typ`,
`odwolany`, `powod_odwolania`, `przypomnienie_wyslane_at`,
`czas_trwania_min`), więc typy w repo też są aktualne. Przy kolejnej migracji
obowiązuje ta sama kolejność:
`npx supabase db push --linked` → `npm run types:db` → `npm run types:check`.

**Stan na 2026-12-20 (repo ↔ produkcja): 18/18 — wdrożone.** `20261220120000_klub_kierownika.sql`
wypchnięto przez `npx supabase db push --linked` (CLI potwierdziło `Applying migration…`),
`npm run check:migrations:drift` pokazuje 18/18, a `npm run types:db` wygenerowało typy z nowymi RPC.

**Stan na 2026-12-08 (repo ↔ produkcja): 12/12 — wdrożone.** Wszystkie 12 plików
jest w bazie produkcyjnej. `20261208180000_utwardzenie_rpc.sql` wypchnięto przez
`npx supabase db push --linked` — CLI połączyło się **tymczasową rolą przez
Management API**, bez pytania o hasło do bazy (szczegóły w „Pułapkach CLI”),
a `npm run check:migrations:drift` pokazuje `12` w repo i `12` w bazie.
`20261208120000` oznaczono na produkcji przez `migration repair --status applied`
**bez wykonania SQL**, bo obiekty już tam były. Konsekwencja: `db push` tej
wersji **już nie powtórzy**, więc świadome utwardzenia z pliku (pusty
`search_path`, `REVOKE … FROM anon`) nie trafiły na produkcję i wymagały osobnej
migracji — to właśnie `20261208180000` (`docs/dokumentacja/09-znane-rozbieznosci.md` §1).

**Stan na 2026-12-07 (produkcja):** 10 z 10 ówczesnych plików było w bazie
produkcyjnej — `supabase migration list --linked` pokazywał 10/10, a
`supabase db push` nie miał nic do wysłania.
`20261207120000` (deklaracje obecności) poszła razem ze zmianą UI
(`lib/supabase/database.types.ts` wygenerowane z żywej bazy), a dwie ostatnie —
`20261207160000_okresy_wolne.sql` (okresy wolne) i
`20261207170000_statystyki_tylko_odbyte.sql` (statystyki liczą tylko odbyte
treningi) — wypchnięto `supabase db push --linked`; wcześniej `--dry-run`
potwierdził, że do wgrania są dokładnie te dwa pliki.

Z `20261206140000` wykonana została **część 1** — `RENAME CONSTRAINT` na
`druzyna_czlonkowie_druzyna_id_user_id_key` → `druzyna_czlonkowie_team_user_key`
(czyli nazwa zgodna z `20261204152000`). Przyjmowanie zaproszeń działa i zostało
zweryfikowane end-to-end na żywej bazie (rodzic: rola `rodzic` + wpis w
`zawodnik_opiekunowie`; RLS: widzi tylko swoje dziecko, nie pisze `obecnosc`;
trener: widzi zgłoszenie i zapisuje `usprawiedliwiony`).

**Część 2** tego pliku (funkcja z `ON CONFLICT (kolumny)` zamiast nazwy
constraintu) to opcjonalne utwardzenie na przyszłość — można ją puścić w SQL
Editor w dowolnym momencie, jest idempotentna. Aplikacja świadomie **nie**
obchodzi już błędów schematu w kodzie: przy rozjeździe dostajesz komunikat
o niespójnej bazie zamiast cichego obejścia.

Baseline powstał z `pg_dump --schema public` i został znormalizowany:
usunięto meta-komendy psql `\restrict` / `\unrestrict`, które dokłada pg_dump
17.11 (chronią przed injection przy `psql -f`). Supabase CLI wykonuje migracje
przez `pgx`, a nie `psql`, więc taka linia kończyła się błędem składni i
wywalała `supabase db push` na czystym projekcie.

**Czego tu celowo nie ma:** dumpów schematów platformowych (`storage`, `auth`,
`realtime`). Zarządza nimi Supabase — wklejenie ich do migracji nadpisuje
obiekty platformy i psuje aktualizacje. W repo były dwa takie pliki po
102 KB (cały schemat `storage` + luźne polityki `USING (true)`); zostały
usunięte, a polityki, które naprawdę są nasze, siedzą w
`20261026191549_storage_policies.sql`.

## Praca lokalna

```bash
npm run db:local:reset   # supabase db reset → migracje + seed od zera
```

`db reset` musi przechodzić na pustej bazie — to jest test, czy migracje są
kompletne.

## Nowa zmiana w bazie

```bash
npx supabase migration new nazwa_zmiany
# edytujesz wygenerowany plik i commitujesz razem z kodem, który z niego korzysta
```

Zasady, które oszczędzają krwi:

- pisz **idempotentnie** (`CREATE TABLE IF NOT EXISTS`, `DROP POLICY IF EXISTS`
  przed `CREATE POLICY`, `CREATE OR REPLACE FUNCTION`), bo migracja może
  zostać uruchomiona na bazie, która już te obiekty ma;
- każdą zmianę uprawnień rób politykami RLS, nie `GRANT`-ami „na skróty";
- nie edytuj plików już zaaplikowanych na produkcji — dodawaj nowe;
- nie wklejaj outputu `pg_dump` bez obróbki (patrz wyżej: `\restrict`).

## Kontrola migracji w CI

```bash
npm run check:migrations
```

Skrypt `scripts/check-migrations.mjs` blokuje merge, gdy:

- nazwa pliku nie jest w formacie `YYYYMMDDHHMMSS_nazwa.sql`,
- dwa pliki mają ten sam znacznik czasu (kolejność byłaby losowa),
- w SQL jest `ON CONFLICT ON CONSTRAINT <nazwa>`, a takiego ograniczenia nie
  ma w żadnej migracji. To dokładnie ten błąd, przez który „Połącz z kontem
  dziecka” zwracało `42704` na produkcji — Postgres zgłasza go dopiero przy
  pierwszym wywołaniu funkcji, więc build i deploy były zielone.

W nowym kodzie używaj **celu kolumnowego**: `ON CONFLICT (kolumna1, kolumna2)`.

## Kontrola pokrycia: kod ↔ migracje

`check:migrations` czyta SQL, ale nie wie, czy obiekt, który **woła kod**,
istnieje w repo. To realna pułapka, bo `database.types.ts` powstaje z bazy
produkcyjnej — TypeScript zna wtedy funkcje i tabele, których żadna migracja
nie tworzy, a `npm run types:check` tego nie zauważy (porównuje z tą samą
produkcją). Tak przeszły niezauważone `zapisz_obecnosc`,
`get_treningi_z_frekwencja` i `log_audit` — na czystej bazie kończyło się to
`42883`/`42P01`.

```bash
npm run check:rpc
```

`scripts/check-rpc-coverage.mjs` zbiera z `app/`, `components/`, `lib/`
wywołania `.rpc('nazwa')` i `.from('nazwa')` i wymaga, żeby nazwa była
zadeklarowana w `supabase/migrations` jako funkcja, tabela albo widok.
Świadome wyjątki (obiekt zostaje tylko na produkcji) dopisuje się do
`JAWNE_WYJATKI` **z uzasadnieniem** — inaczej bramka ich nie przepuści.

## Kontrola rozjazdu: repo ↔ baza

`check:migrations` czyta tylko pliki. Nie wie, czy migracja z `main` została
w ogóle wykonana na bazie — a to jest realne ryzyko: kod zakłada tabelę, której
w bazie nie ma, i użytkownik dostaje `42P01`/`42704` dopiero po kliknięciu.

```bash
npm run check:migrations:drift
```

Skrypt (`scripts/check-migration-drift.mjs`) woła `supabase migration list` i:

- **błąd** (exit 1), gdy wersja jest w repo, a nie ma jej w bazie — czyli kod
  wyprzedził bazę. Naprawa: `supabase db push` albo workflow „Migracje DB”.
- **ostrzeżenie** (exit 0), gdy wersja jest w bazie, a nie ma jej w repo —
  zmiana zrobiona ręcznie w SQL Editorze. Uzgodnij historię:
  `supabase migration repair --status reverted <wersja>`.
- **exit 0 z komunikatem „pomijam”**, gdy nie ma `SUPABASE_DB_URL` ani
  podłączonego projektu (`supabase link`). Dzięki temu forki bez sekretów mają
  zielone CI.

To samo dotyczy typów: `npm run types:check` porównuje `lib/supabase/database.types.ts`
z żywym schematem i wywala się, gdy plik w repo jest starszy niż baza.

## Lint kodu w bazie (`db:lint`)

```bash
npm run db:lint
```

`scripts/db-lint.mjs` woła `supabase db lint` (rozszerzenie `plpgsql_check`)
i kompiluje **ciała funkcji w bazie**: łapie złe typy, nieistniejące kolumny,
martwe zmienne — czyli klasę błędów, która w RPC wychodzi dopiero w runtime
(albo wcale, gdy wołanie siedzi w `try/catch`).

Trzy rzeczy warte zapamiętania:

- to **nie** jest zamiennik `db reset` — lint patrzy na bazę, do której się
  łączy, a nie na pliki z `supabase/migrations`. Świeżej migracji nie sprawdzi,
  dopóki nie zostanie wgrana;
- `--fail-on error` (a nie `warning`): drobne ostrzeżenie plpgsql nie może
  blokować `main`;
- CLI wypisuje wynik **na stderr**, razem z `Initialising login role...` —
  skrypt scala strumienie (`2>&1`) i odfiltrowuje szum, inaczej sukces wygląda
  jak puste wyjście. Ta sama pułapka co przy `migration repair`.

Bez `SUPABASE_DB_URL` i bez `supabase link` skrypt kończy się kodem 0
z adnotacją „Lint bazy pominięty”.

**Czego `db:lint` nie sprawdza:** to `plpgsql_check`, czyli typowanie ciał
funkcji. Reguły bezpieczeństwa Supabase — `function_search_path_mutable`,
`rls_disabled_in_public` i pozostałe — należą do Database Lintera i widać je
tylko w **Dashboard → Advisors → Security**. Zielony `db:lint` nie znaczy więc
„brak ostrzeżeń bezpieczeństwa”. Po wdrożeniu `20261208180000_utwardzenie_rpc.sql`
(2026-12-08) cztery pozycje `function_search_path_mutable` znikają właśnie
stamtąd — a że ACL faktycznie zamknęło się na produkcji, potwierdza test
behawioralny przez PostgREST: `anon` dostaje `401 {"code":"42501","message":
"permission denied for function …"}` na `log_audit` i `get_treningi_z_frekwencja`,
podczas gdy nieutwardzona `check_rate_limit` dalej odpowiada `200`.

## Pułapki CLI (2026-12-08)

- **nie uruchamiaj dwóch `supabase` CLI równolegle** (np. `db:lint` i
  `db push --dry-run` w jednym momencie). Dzielą tymczasową rolę logowania
  `cli_login_postgres` i druga komenda pada na
  `FATAL: password authentication failed for user "cli_login_postgres" (28P01)`
  — wygląda jak złe hasło, a jest wyścigiem. Sekwencyjnie działa;
- **`db push` nie potrzebuje hasła do bazy, ale potrzebuje wejścia.** CLI zakłada
  tymczasową rolę (`Initialising login role...`) przez Management API i pyta
  tylko o potwierdzenie `[Y/n]`. Uruchomiony w tle bez terminala **wisi na tym
  promptcie** (w logu widać sam `pm exec supabase db push`) — łatwo to pomylić
  z pytaniem o hasło. Wariant działający bez TTY:

  ```powershell
  @('', 'y') | npx supabase db push --linked
  ```
- brak błędu w `migration list --linked` czy `db push --dry-run` nie dowodzi, że
  `db push` się powiedzie (oba idą przez Management API). Dowodem jest dopiero
  `migration list --linked` **po** pushu — obie kolumny (`local`/`remote`) muszą
  się domknąć — oraz `npm run check:migrations:drift`;
- CLI pisze większość komunikatów na stderr, więc PowerShell oznacza udane
  polecenie jako `NativeCommandError` z kodem 1. Prawdę mówi kod wyjścia
  i `supabase migration list --linked`.

## Typy bazy (generowane)

```bash
npm run types:db     # zapisz świeże typy → lib/supabase/database.types.ts (commit)
npm run types:check  # tylko sprawdź (CI); exit 0 bez dostępu do bazy
```

Plik jest generowany przez `supabase gen types typescript --schema public`
(źródło: `--linked` lokalnie, `SUPABASE_DB_URL` w CI). Nagłówek pliku jest
doklejany przez `scripts/db-types.mjs` — nie edytuj pliku ręcznie, bo zmiana
zostanie nadpisana i wywali bramkę. Typy wierszy bierz z `Database['public']['Tables'][…]['Row']`,
zamiast rzutować `as unknown as Wiersz[]` — wtedy brak kolumny to błąd `tsc`,
a nie wyjątek w produkcji.

## Ręczne wgranie migracji (workflow)

`.github/workflows/db-migrate.yml` → **Actions → Migracje DB → Run workflow**:

1. wybierz środowisko (`staging` albo `production`),
2. wpisz `APPLIKUJ` w polu potwierdzenia (zabezpieczenie przed „klik w ciemno”),
3. workflow pokaże `supabase migration list`, wykona `supabase db push`
   i wypisze listę po zmianie.

Wymaga sekretów: `SUPABASE_DB_URL` (produkcja) i `SUPABASE_DB_URL_STAGING`
(staging, może wskazywać osobny projekt/branch). Ten sam `SUPABASE_DB_URL`
używa job `baza` w `ci.yml` (dry-run dryfem: drift + types), więc rozjazd jest
widoczny już na PR.

**Stan na 2026-12-08:** w repo są tylko sekrety Vercela — `SUPABASE_DB_URL`
nie istnieje. Bez niego workflow „Migracje DB” pada na kroku „Wybierz bazę
docelową” (`Brak sekretu SUPABASE_DB_URL`, `db push` pominięty), a job `baza`
w `ci.yml` pomija drift, typy i `db:lint` z adnotacją „Bramka migracji
pominięta” / „Lint bazy pominięty”. Czyli dopóki sekret nie istnieje,
wszystkie trzy bramki są bezczynne, a rozjazd repo↔baza wykrywa wyłącznie
lokalne `npm run check:migrations:drift` i `npm run db:lint`
(oba korzystają z `supabase link`, nie z sekretu).

## Podłączenie istniejącej (produkcyjnej) bazy

Baseline opisuje stan bazy produkcyjnej z 2026-10-26. Jeśli produkcja **już**
ma te obiekty, nie wolno ich tworzyć drugi raz — historię migracji trzeba
oznaczyć jako zaaplikowaną:

```bash
npx supabase link --project-ref <ref>
npx supabase migration list                     # porównanie lokalnie ↔ zdalnie
npx supabase migration repair --status applied 20261026110026 20261026191549
```

Dopiero potem `npx supabase db push` wgrywa tylko brakujące migracje.

Uwaga na PowerShella: `supabase migration repair` wypisuje `Initialising login
role...` na **stderr**, a PowerShell pokazuje to jako `NativeCommandError`
i kod wyjścia 1 — mimo że polecenie się udało. Sukces sprawdzaj przez
`supabase migration list --linked` (pary `local`/`remote`), nie przez kod
wyjścia. Dokładnie tak wyglądało domknięcie `20261208120000` (2026-12-08).

Gdyby okazało się, że produkcja rozjechała się z repo (zmiany robione ręcznie
w dashboardzie), jedynym pewnym sposobem jest ponowny dump i podmiana
baseline'u:

```bash
npx supabase db dump --schema public -f supabase/migrations/<timestamp>_baseline.sql
# następnie: usuń \restrict/\unrestrict, dodaj nagłówek, `migration repair --status applied`
```

Do wykonania tej komendy potrzebne jest hasło bazy (`supabase login` +
hasło projektu) — dlatego nie zrobiono tego automatycznie w repo.
