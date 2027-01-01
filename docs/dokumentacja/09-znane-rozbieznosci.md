# 09 — Znane rozbieżności i ryzyka

Ten dokument jest **audytem stanu repo**, nie listą życzeń produktowych.
Każda pozycja ma dowód (plik/komenda) i rekomendację. Kolejność = priorytet.

## 1. RPC i audit log — domknięte migracją `20261208120000`

**Waga: była wysoka; naprawione w tym repo.**

`lib/supabase/database.types.ts` powstaje z **bazy produkcyjnej**, w której
funkcje `zapisz_obecnosc`, `get_treningi_z_frekwencja` i `log_audit` istnieją,
ale wcześniejsze migracje ich nie tworzyły. Na czystym projekcie po
`supabase db reset` kończyło się to błędem:

| Objaw | Miejsce |
| --- | --- |
| „function public.zapisz_obecnosc does not exist” | `app/(app)/kalendarz/[id]/obecnosc/actions.ts:46,91` |
| pulpit bez wydarzeń (RPC `get_treningi_z_frekwencja`) | `app/(app)/dashboard/page.tsx:113-141` |
| audit po cichu nie działa (`try/catch`) | `app/(app)/kalendarz/actions.ts:56-65` |

Migracja `supabase/migrations/20261208120000_brakujace_rpc.sql` domyka to
(audit log na produkcji już istnieje, w repo go brakowało; użyte
`CREATE TABLE IF NOT EXISTS` niczego nie nadpisze):

| Element | Co robi |
| --- | --- |
| `public.audit_log` | tabela śladu (RODO-03): `user_id`, `action`, `entity_type`, `entity_id`, `details`, `ip`, `user_agent`, `created_at`; RLS bez polityk, więc czyta tylko `service_role`. `ip` i `user_agent` zostają puste, bo produkcyjna funkcja ich nie wypełnia |
| `public.log_audit(text, text, text, jsonb)` | `SECURITY DEFINER`, jeden `INSERT` z `auth.uid()`; bez walidacji `p_action` (`NULL` kończy się błędem `23502` z ograniczenia `NOT NULL`) |
| `public.zapisz_obecnosc(bigint, jsonb)` | `INVOKER`, pętla po tablicy wpisów z `ON CONFLICT (trening_id, zawodnik_id) DO UPDATE`; **bez własnej walidacji** — zapis ograniczają polityki RLS tabeli `obecnosc` |
| `public.get_treningi_z_frekwencja(uuid[], date, date)` | `obecni` = `obecny` + `spozniony`, `nieobecni` = pozostałe wpisy (jak w statystykach); `INVOKER`, więc RLS ogranicza wynik |

Ciała `log_audit` i `zapisz_obecnosc` porównano z żywą bazą (`pg_get_functiondef`,
odczyt 2026-12-08) i przepisano **1:1**. Pierwsza wersja tej migracji była
rekonstrukcją „z miejsc wywołań” i dokładała rzeczy, których produkcja nie ma:
`user_agent` z nagłówków żądania, walidację statusów, odrzucanie duplikatów,
sprawdzanie przynależności zawodnika do drużyny i delegację do
`zapisz_obecnosc_bezpiecznie`. To zostało usunięte — inaczej pierwszy `db push`
zmieniłby zachowanie produkcji po cichu. Gdybyśmy tych zabezpieczeń chcieli,
należą się osobnej migracji z własnym uzasadnieniem.

| Aspekt | Produkcja | Repo (`20261208120000`) |
| --- | --- | --- |
| `log_audit` | `SECURITY DEFINER` | `SECURITY DEFINER` |
| `zapisz_obecnosc` | bez `DEFINER` (INVOKER) | `INVOKER` |
| `get_treningi_z_frekwencja` | `INVOKER`, `spozniony` liczy się do `obecnych` | tak samo |
| `search_path` | brak (`proconfig = null`) | `''` + kwalifikacja `public.` — zamyka finding `function_search_path_mutable` przy `SECURITY DEFINER` |
| ACL | domyślne granty Supabase, czyli również `PUBLIC`/`anon` | `REVOKE … FROM PUBLIC, anon`, `GRANT` tylko `authenticated` |

Wykonane 2026-12-08 (wybrany wariant minimalny): wersję dopisano do historii
produkcji przez `npx supabase migration repair --status applied 20261208120000
--linked` — **bez wykonania SQL**. Potwierdzenie: `supabase migration list
--linked` pokazuje 11/11 par `local`/`remote` (`20261208120000` w obu
kolumnach), a `npm run check:migrations:drift` kończy się zielono.

Konsekwencja, o której trzeba pamiętać: skoro wersja jest już w
`schema_migrations`, `db push` **nigdy nie powtórzy** tego pliku. Produkcja ma
więc funkcje w wersji wyjściowej (bez `search_path`, z domyślnym grantem dla
`anon`), a repo — wersję utwardzoną. To jedyny rozjazd repo↔produkcja i dotyczy
wyłącznie bezpieczeństwa: żaden call site nie woła tych RPC bez logowania
(sprawdzone wszystkie `rpc(...)` w `app/`; `proxy.ts:28,75` przekierowuje
niezalogowanych). Zrównanie zrobiła **nowa** migracja
`20261208180000_utwardzenie_rpc.sql` (akapit niżej) — nie edycja tego pliku.

`is_team_member` i `is_team_admin` zostają poza migracją: istnieją w bazie
produkcyjnej, ale **nikt ich nie woła** (role liczą `team_role_is_member`
i `team_role_is_manager`). To pozostałość startera Supabase — po `db reset`
po prostu ich nie będzie.

**Zrobione 2026-12-08: `supabase/migrations/20261208180000_utwardzenie_rpc.sql`.**
Zakres wyszedł szerszy niż trzy RPC, bo przy okazji sprawdzenia całego schematu
okazało się, że bez `search_path` działa jeszcze trigger `set_user_id()`
(`SECURITY DEFINER`, widoczny w zrzucie `20261026110026_init_schema.sql`) —
on też jest w tej migracji. Poza zakresem zostały świadomie:

- `check_rate_limit` — ma już `SET search_path TO 'public'`, a jego ciało używa
  **niekwalifikowanych** nazw relacji, więc przejście na `''` wywaliłoby
  limitowanie ruchu w runtime (nie „utwardzamy” przez zepsucie);
- `is_team_member` / `is_team_admin` — patrz akapit niżej.

Ciała funkcji są 1:1 z produkcją; zmieniają się wyłącznie `search_path` i ACL.
Trzy RPC wołane z aplikacji są `DROP` + `CREATE` (jak w `20261208120000`, bo
`CREATE OR REPLACE` nie zmienia nazw parametrów), `set_user_id` — `CREATE OR
REPLACE`, bo `DROP` zabrałby triggery.

**Wdrożone 2026-12-08 — plik jest na produkcji, drift 12/12.** Wypchnięte
`npx supabase db push --linked`; CLI łączy się tymczasową rolą przez Management
API, więc **hasło do bazy nie było potrzebne** (patrz `supabase/README.md` →
„Pułapki CLI” — prompt, na którym wcześniej „wisiało”, to potwierdzenie `[Y/n]`,
nie pytanie o hasło). `supabase migration list --linked` pokazuje
`20261208180000` w obu kolumnach, `npm run check:migrations:drift` — 12/12.

Weryfikacja nie opiera się na samym wpisie w historii; sprawdzono **zachowanie**
na produkcji przez PostgREST:

| Test (klucz `anon`) | Wynik |
| --- | --- |
| `rpc/check_rate_limit` — funkcja **nie**utwardzona | `200`, `{"max":1000,"count":1,"allowed":true}` |
| `rpc/log_audit` | `401`, `42501` |
| `rpc/get_treningi_z_frekwencja` | `401`, `{"code":"42501","message":"permission denied for function get_treningi_z_frekwencja"}` |

`401/42501` to odmowa **uprawnienia** (a nie „nie ma takiej funkcji”, co dałoby
`PGRST202`), a `200` na `check_rate_limit` w tym samym teście pokazuje, że `anon`
nadal może wołać to, czego świadomie nie zamykaliśmy. Ciała funkcji pod pustym
`search_path` też działają: `get_treningi_z_frekwencja` zwróciła wiersze jako
`service_role`, a `log_audit` (też `service_role`) wstawił wpis do `audit_log`
z `user_id = null`, po czym wpis usunięto.

Do potwierdzenia zostaje tylko panel: cztery pozycje
`function_search_path_mutable` w **Dashboard → Advisors → Security**.
**Bramka `npm run db:lint` tego nie pokaże** — to `plpgsql_check` (typowanie
kodu), a nie security linter, więc jest zielona przed i po.

Jeśli chcesz zobaczyć katalog wprost (wymaga SQL Editora w panelu — CLI nie ma
jak odpalić `SELECT`-a bez hasła do bazy):

```sql
select p.proname, p.prosecdef, p.proconfig, p.proacl
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('log_audit','zapisz_obecnosc',
                    'get_treningi_z_frekwencja','set_user_id');
-- proconfig = {"search_path=\"\""}, w proacl brak anon i PUBLIC
```

Żeby taki rozjazd nie powstał po raz trzeci, `npm run check:migrations` ma od
teraz trzecią regułę: **każda funkcja `SECURITY DEFINER` w nowej migracji musi
mieć `SET search_path`** (zrzut `20261026110026_init_schema.sql` jest z tego
zwolniony jako historia).

### 1a. Żeby to się nie powtórzyło: `npm run check:rpc`

Ta klasa błędu nie miała żadnej bramki: `check:migrations` patrzy na SQL,
a `types:check` — na produkcję, czyli na bazę, w której brakujące obiekty
są. Nowy `scripts/check-rpc-coverage.mjs` zbiera `.rpc('…')` i `.from('…')`
z `app/`, `components/`, `lib/` i wymaga, żeby każda nazwa miała twórcę
w `supabase/migrations`. Uruchamiany w jobie `Type check & Build`.

Ograniczenia (świadome): łapie tylko **literalne** nazwy — `rpc(zmienna)`
przejdzie niezauważony; nie sprawdza sygnatur ani typów argumentów.
Bramkę przetestowano na sztucznym repo z brakującą funkcją i brakującą
tabelą — oba przypadki kończą się kodem 1 i wskazaniem `plik:linia`.

## 2. `npm run dev:local` — naprawione

**Waga: była wysoka; naprawione.**

Stara wersja `scripts/dev-local.ps1` czytała nieistniejący baseline
`20261026191736_init_schema.sql` (w repo jest `20261026110026`), więc
`ReadAllText` rzucał wyjątek, a skrypt w ogóle nie startował. Dodatkowo
kopiował tylko 2 z 10 migracji, przez co lokalna baza nie miała modułu
rodzica, deklaracji obecności, okresów wolnych ani poprawki statystyk.

Teraz skrypt:

- iteruje po **wszystkich** `supabase/migrations/*.sql`, usuwa z nich
  `\restrict`/`\unrestrict` i `CREATE SCHEMA public;` (to jedyna różnica
  względem repo), po czym zapisuje kopie do `supabase/.local/supabase/migrations`;
- usuwa z `.local` pliki, których nie ma już w repo (np. stary baseline);
- dokłada migrację z bucketem `club-logos` i pusty `seed.sql`;
- dopiero potem robi `supabase start` (i `db reset`, gdy podasz `-Reset`).

Plik był dodatkowo **poza repo** — `.gitignore` ignorował `*.ps1`, więc na
świeżym klonie `npm run dev:local` nie miał czego uruchomić. Dodano wyjątek
`!scripts/dev-local.ps1`; sam plik jest wersjonowany od commita `9d7727a`
(kontrola: `git ls-files scripts/dev-local.ps1`).

Sprawdzenie po uruchomieniu:

```powershell
npx supabase migration list --workdir supabase/.local   # 15 pozycji: 14 z repo + bucket
npm run dev:local -- -Reset
```

> **Ograniczenie:** w środowisku, w którym pisano ten dokument, nie było
> Dockera, więc skrypt sprawdzono statycznie (parser PowerShell + logika
> kopiowania). Pełny `supabase db reset --local` z nową migracją warto
> potwierdzić na maszynie z Dockerem — to jedyny test, który dowodzi, że
> `get_treningi_z_frekwencja` i `zapisz_obecnosc` faktycznie się kompilują.

## 3. Dokumentacja historyczna rozjechała się z kodem

**Waga: średnia** — kosztuje czas podczas onboarding.

| Miejsce | Co mówi | Stan faktyczny |
| --- | --- | --- |
| `README.md` (sekcja o testach) | „29/29 E2E”, „`tests/14-rodzic-ustawienia.spec.ts`” | jest **20** specyfikacji (`tests/01…20-*.spec.ts`); rodzica dotyczą cztery: `13-rodzic-deklaracje`, `14-rodzic-ustawienia`, `15-rodzic-szybka-obecnosc`, `17-rodzic-kalendarz` |
| `docs/notatka-2026-12-06.md` | `tests/13-rodzic-nieobecnosc.spec.ts`, 120 testów jednostkowych | plik nie istnieje; jest 279 testów w 24 plikach |
| `docs/notatka-2026-12-06.md` | e-mail przez Resend (`RESEND_API_KEY`, `lib/email.ts`) | moduł był usunięty 2026-12-08 (zero wywołań), a 2026-12-10 wrócił jako kanał **zaproszeń dla rodziców** (`createParentInvite` → `after()` → Resend); powiadomienia o deklaracjach nadal push-only |
| `docs/notatka-2026-12-06.md` | plakietka „nowe decyzje” z `panel_odczyty` | flow usunięty, tabela nieużywana |
| `README.md` | „7 plików migracji” w starszych akapitach | jest 20 plików (`ls supabase/migrations/*.sql \| wc -l`; `npm run check:migrations` potwierdza) |

Rekomendacja: notatkę traktować jako zapis historyczny (data w nazwie),
a bieżące liczby brać z tego zestawu dokumentów i z `npm test`.

## 4. Martwe elementy schematu i kodu

| Element | Dowód | Uwaga |
| --- | --- | --- |
| `panel_odczyty` | brak odczytów w `app/`, `lib/`, `components/` | tabela + typy, zero użyć; `docs/wdrozenie-push.md` opisuje ją jako otwartą decyzję |
| `zawodnicy.has_consent` | tylko `database.types.ts` | kolumna istnieje, aplikacja nigdy jej nie ustawia ani nie czyta |
| `zgloszenia_nieobecnosci` | brak zapisów/odczytów w kodzie | świadoma historia po zmianie modelu na `deklaracje_obecnosci` |
| `zawodnicy.user_id`, `treningi.user_id` | brak użycia w UI | pozostałość po modelu „jeden trener = właściciel wiersza” |
| `get_zawodnicy_counts()` | brak wywołań | liczenie kadry robi `page.tsx` zwykłym zapytaniem |

Nie usuwaj ich „przy okazji” bez migracji i decyzji produktowej — drop bywa
nieodwracalny, a część danych może być potrzebna do historii.

## 5. Duplikacja logiki profilu — **naprawione 2026-12-08**

**Waga: była niska** — dług techniczny, nie błąd. Został zamknięty, bo dotyczył
danych użytkownika: poprawka imienia musiała trafić w dwa miejsca, a rozjazd
był niewidoczny dla `tsc` i testów.

Stan przed:

- `lib/profil-akcje.ts` → `aktualizujProfil(formData)` (trener i rodzic,
  bez `service_role`);
- `app/(app)/profil/actions.ts` → `zaktualizujProfil(prevState, formData)`
  (starsza wersja) **oraz** `usunKonto` w tym samym pliku;
- dwa formularze: wspólny `components/ProfilForm.tsx` i duplikat
  `app/(app)/profil/ProfilForm.tsx` (`useActionState` + własna karta i banery);
- `/profil` rewalidował `/profil`, `/dashboard`, `/kadra`, `/kalendarz`,
  a `/ustawienia` — `/ustawienia`, `/profil`, `/dashboard`, `/rodzic`,
  `/rodzic/ustawienia`. Zapis u trenera zostawiał stary nagłówek w drugim
  zestawie tras i odwrotnie.

Co zostało zrobione:

| Zmiana | Plik |
| --- | --- |
| Jedna akcja zapisu, rewalidacja = suma tras obu paneli | `lib/profil-akcje.ts` |
| Usuwanie konta wyprowadzone do `lib/` (obok `auth-akcje.ts` i `profil-akcje.ts`) | `lib/konto-akcje.ts` |
| Usunięte: `zaktualizujProfil`, `ProfilFormState` i duplikat formularza | `app/(app)/profil/{actions.ts,ProfilForm.tsx}` — **skasowane** |
| `/profil` renderuje wspólny formularz (w karcie, żeby wygląd się nie zmienił) | `app/(app)/profil/page.tsx` |
| Import `usunKonto` z `lib/`, a nie z wnętrza trasy `(app)` | `components/DeleteAccountButton.tsx` |
| Strażnik układu modułów (5 asercji) | `lib/profil-akcje.test.ts` |

Dalszy ciąg (2026-12-25): `/profil` przestał być drugim panelem konta.
Zgody RODO i kopia zapasowa JSON (jedyne sekcje, które były tylko tam)
przeniosły się do `/ustawienia`, formularz opinii ma link w Ustawieniach,
a pod `/profil` został `redirect('/ustawienia')` dla starych linków.
Własny `loading.tsx` trasy skasowany, logo klubu zostało w
`/druzyny/[id]/edytuj`. Strażnik: `lib/profil-akcje.test.ts` (przekierowanie
+ obecność sekcji zgód i eksportu w Ustawieniach).

Odstępstwo od pierwotnej rekomendacji: usuwanie konta trafiło do
`lib/konto-akcje.ts`, a nie `account-actions.ts` w katalogu trasy — repo trzyma
akcje współdzielone w `lib/*-akcje.ts` (`auth`, `profil`, `powiadomienia`),
a `components/` nie powinien importować plików z wnętrza grupy tras.

### 5.1 Imię i nazwisko z rejestracji — **naprawione 2026-12-11**

**Waga: średnia** — widoczny brak danych na ekranie konta, nie tylko dług.

Formularz rejestracji ma JEDNO pole „Imię i nazwisko” i zapisuje je jako
`full_name`, a wszystkie ekrany czytały osobne `imie` i `nazwisko`. Konto
założone przez rejestrację (każde konto rodzica z zaproszenia) miało więc
w `/rodzic/ustawienia` puste pola profilu, a jego pulpit witał go gołym
„Cześć!”. Test E2E tego nie łapał, bo fixture `tests/rodzic-dane.ts` tworzy
konto kluczem service-role z gotowymi `imie`/`nazwisko`.

Co zostało zrobione:

| Zmiana | Plik |
| --- | --- |
| Jedno miejsce odczytu: `imie`/`nazwisko` → `full_name` → `name` (Google) | `lib/profil.ts` (`daneProfilu`, `rozbijPelneImie`) |
| Rejestracja zapisuje `full_name` **oraz** rozbite `imie`/`nazwisko` | `app/auth/sign-up/page.tsx` |
| Ekrany konta i powitania czytają przez `daneProfilu()` (trener + rodzic) | `app/(app)/ustawienia/page.tsx`, `app/(app)/profil/page.tsx`, `app/(app)/dashboard/page.tsx`, `app/(rodzic)/rodzic/page.tsx`, `app/(rodzic)/rodzic/ustawienia/page.tsx` |
| Testy: podział pełnego imienia, fallback, śmieci w metadanych | `lib/profil.test.ts` |
| Strażnik: ekrany nie wracają do `user_metadata.imie` wprost | `lib/profil-akcje.test.ts` |

Samo `full_name` zostaje w metadanych — korzystają z niego ekrany pokazujące
pełne imię jednym ciągiem (lista rodziców w karcie zawodnika, podpowiedź przy
edycji drużyny), a formularz profilu przy zapisie nadpisuje tylko `imie`
i `nazwisko`.

### 5.2 Ekran obecności i pulpit rodzica — **poprawione 2026-12-11**

**Waga: niska** — czytelność i spójność, nie utrata danych.

Pięć uwag z przeglądu trenera, wszystkie widoczne na zrzutach:

| Problem | Co było nie tak | Poprawka |
| --- | --- | --- |
| „nieneutralny przycisk” ✓/✗ na liście obecności | zaznaczony przycisk dostawał pełny gradient (`from-green-500 to-green-700`), cień i `scale-105`, więc obok neutralnego sąsiada wyglądał jak inna kontrolka; na desktopie dochodziło szare tło na hover (trzeci stan). Po pierwszej poprawce kolor został jeszcze na ikonach **niewybranych** przycisków (`text-ok` / `text-danger`), więc 15 wierszy nadal świeciło zielenią i czerwienią — trener zgłosił to po wdrożeniu: „nie ma neutralnego” | jedna baza `border-line bg-overlay-1 text-fg-muted` na obu szerokościach (szara ikona w spoczynku, `hover:text-fg`), wybór = `bg-green-500/20` / `bg-red-500/20` + kolor obramowania i ikony; kolorowy zostaje tylko podpis statusu pod imieniem (`ZawodnikRow.tsx`) |
| wybór drużyny na ekranie obecności | przełącznik `TopBar` dublował wybór z pulpitu i zabierał miejsce w nagłówku | `TopBar` usunięty z `/kalendarz/[id]/obecnosc` |
| powrót z obecności zawsze do kalendarza | trener wchodzący z pulpitu (karta „do sprawdzenia”, „Nadchodzące”, stopka mobilna) po strzałce lądował w kalendarzu | parametr `?powrot=` (`pulpit` / `kalendarz` / `statystyki`) obsługiwany przez `lib/obecnosc-powrot.ts`; linki z pulpitu i statystyk buduje `linkObecnosci()`; brak parametru = kalendarz |
| powitanie „Cześć, tata!” u rodzica | konta rodziców często mają w profilu „tata”/„mama” zamiast imienia | pulpit rodzica mówi samo „Cześć!” — bez imienia |
| powody widoczne przy „Obecny” | panel powodów był przywiązany do własnej deklaracji rodzica (`status === 'nieobecny'`), a nie do widocznego statusu: gdy trener poprawił zgłoszenie na „obecny”, u rodzica zostawał otwarty panel z podświetlonym „Sprawy rodzinne” obok zielonego „Obecny” (zgłoszenie trenera: „dziecko przyszło, trener zmienia na obecny, a u rodzica nadal widać powód”) | panel, „Wyczyść”, dopisek „Nieobecność zgłoszona · …” i podpowiedź o opcjonalnym powodzie renderują się tylko przy `widocznaNieobecnosc` (własna nieobecność **i** widoczny status `nieobecny`), a etykietę powodu liczy `etykietaPowoduNieobecnosci` — po korekcie na „obecny” powód znika, po cofnięciu wpisu trenera wraca |

Strażnicy: `lib/obecnosc-powrot.test.ts` (mapowanie i budowa linków),
`lib/obecnosc-ekran.test.ts` (neutralne przyciski, brak `TopBar`, powrót),
`lib/rodzic-pulpit.test.ts` (powitanie i panel powodów). Formularz profilu
rodzica nadal pokazuje imię i nazwisko — z niego rodzic może poprawić „tata”
na prawdziwe imię.

### 5.3 Deklaracja rodzica i wpis trenera — **poprawione 2026-12-11**

**Waga: średnia** — bez tego rodzic patrzył na stan sprzed decyzji trenera.

| Problem | Co było nie tak | Poprawka |
| --- | --- | --- |
| zmiana u jednej strony widoczna u drugiej dopiero po przeładowaniu | `revalidatePath` po zapisie unieważnia trasę tylko temu, kto kliknął; rodzic z odłożonym telefonem patrzył na stan sprzed decyzji trenera (i odwrotnie) | `components/AutoOdswiez.tsx` — automat co 20 s (pauza w ukrytej karcie, nadrabianie po `visibilitychange`/`focus`/`online`) plus przycisk „Odśwież”, na liście obecności i na obu ekranach rodzica; `ObecnoscForm` przelicza wiersze po sygnaturze z serwera, pomijając te w trakcie zapisu |
| lista obecności obrastała w plakietki i dodatkowe akcje | wiersz pokazywał „od rodzica · Choroba” i przycisk „usuń” (kasowanie deklaracji kluczem serwisowym przez `lib/deklaracje-kadra.ts`), choć model jest prostszy: rodzic zgłasza obecność albo nieobecność, a trener koryguje to tapnięciem | plakietki i przycisk „usuń” usunięte razem z `usunDeklaracjeRodzica` i helperem na `service_role`; wiersz pokazuje nazwisko, status i dwa przyciski, a korekta trenera to jego nowszy wpis w `obecnosc` (ostatni zapis wygrywa). Bez migracji i bez dodatkowego klucza w środowisku |
| korekta trenera nie zmieniała statusu u rodzica | dane o wpisie trenera docierały do panelu rodzica (`widoczny`), ale był to tylko szary dopisek: podświetlony przycisk i plakietka w „Twoich deklaracjach obecności” liczyły się wyłącznie z deklaracji rodzica. Efekt zgłoszony przez trenera: u niego „Nieobecny”, u rodzica nadal zielone „Obecny” | status u rodzica = **ostatni zapis** (`ostatniZapis`), tak jak na liście obecności: `ObecnoscSzybka` podświetla `widoczny?.status ?? status` i dopisuje „Trener zapisał: … · Twoje zgłoszenie: …”, a karta dziecka dostała `widoczny` także dla starszych deklaracji (`getDzieckoSzczegoly` pyta o `obecnosc` dla wydarzeń z obu list). Powody i „Wyczyść” zostają przy własnej nieobecności rodzica — i tylko dopóki jest widoczna (wiersz niżej) |
| powód zostawał u rodzica po korekcie trenera | gdy rodzic zgłosił nieobecność z powodem, a trener potem zapisał „obecny” (dziecko przyszło), u rodzica status zmieniał się na „Obecny”, ale panel powodów zostawał z podświetlonym „Sprawy rodzinne” — ekran mówił dwie rzeczy naraz. Zgłoszenie trenera: „po synchronizacji u rodzica jest zmiana na obecność, ale nadal widać u rodzica powód (usunąć powód)” | `ObecnoscSzybka` liczy panel z widocznego statusu (`widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny'`), a etykietę powodu bierze z `etykietaPowoduNieobecnosci(biezacy, powod)` (karta dziecka z `etykietaPowoduNieobecnosci(status, deklaracja.powod)`) — bez fallbacku „Inne”. Wiersz w bazie zostaje (nic nie ginie), a po cofnięciu wpisu trenera powód wraca razem ze zgłoszeniem |
| powód nieobecności ginął u trenera | po usunięciu plakietki „od rodzica · Choroba” (punkt wyżej) wiersz listy mówił samo „Nieobecny”, więc trener nie wiedział, czy dziecko jest chore, czy wyjechało — powód widział wyłącznie rodzic. Zgłoszenie trenera: „w przypadku gdy rodzic zgłosi nieobecność z wybranym powodem, u trenera ma się powód wyświetlić” | powód wraca jako zwykły dopisek przy statusie („Nieobecny · Choroba”), bez plakietki i bez przycisku: `etykietaPowoduNieobecnosci` (`lib/deklaracje.ts`) zwraca etykietę tylko przy widocznej nieobecności, a `ObecnoscForm` podaje `powod` z deklaracji rodzica do `ZawodnikRow`. Gdy ostatni zapis mówi „obecny” (trener poprawił zgłoszenie), powód znika |

Strażnicy: `lib/obecnosc-synchronizacja.test.ts` (brak plakietek i kasowania,
`AutoOdswiez`, oba ekrany rodzica, status u rodzica z ostatniego zapisu, powód
zgłoszenia dopisany do wiersza, chowanie powodu po korekcie na „obecny”),
`lib/rodzic-pulpit.test.ts` (panel powodów tylko przy widocznej nieobecności),
`lib/deklaracje.test.ts` (`etykietaPowoduNieobecnosci`),
`tests/13-rodzic-deklaracje.spec.ts` (rodzic zgłasza nieobecność z powodem →
trener widzi status **i powód**, koryguje go tapnięciem (powód znika) →
**rodzic widzi tę korektę i nie widzi już powodu** → trener cofa własny wpis
i powód wraca; zgłoszenie rodzica zostaje nietknięte, a rodzic ma przycisk
„Odśwież”).

## 6. Drobniejsze obserwacje

| Obserwacja | Dowód | Wpływ |
| --- | --- | --- |
| `supabase/config.toml` wskazywał `sql_paths = ["./seed.sql"]`, ale pliku nie było w repo | `Get-ChildItem supabase -File` → tylko `.gitignore`, `config.toml`, `README.md` | **naprawione 2026-12-08:** dodano `supabase/seed.sql` (komentarz + wyjaśnienie, że dane demo tworzy `ensureDemoSeeded()`, nie SQL). Bez pliku `supabase db reset` w korzeniu repo mógł paść na odczycie seeda |
| `get_obecnosc_view(int)` jest w typach, ale nie w migracjach i nie w kodzie | `database.types.ts:806`, brak wywołań `.rpc` | martwy RPC z produkcji; nie odtwarzamy go — ekran obecności składa dane zwykłymi zapytaniami |
| `get_zawodnicy_counts` deklaruje `count`, a SQL zwraca `cnt` | `database.types.ts:836-842` vs baseline | nikt tego RPC nie woła, więc rozjazd ujawni się dopiero przy pierwszym użyciu |
| Pliki w `app/` bez referencji w kodzie: `838ddad6-….jpg`, `logo.jpg`, `talentmobile.jpg` | `git ls-files` je śledzi, ale grep w `app/`, `lib/`, `components/` nic nie znajduje | **usunięte 2026-12-08** (`git grep` po `*.ts/tsx/json/css/md` nie dał żadnego trafienia poza tym wpisem) — ~186 KB mniej w repo. `opengraph-image.png`, `twitter-image.png`, `apple-icon.png` zostają: to konwencje Next |
| Martwe pliki w `public/`: `talent-landing-v10-intro.html` (34 KB), `wordmark-transparent-400/800.png`, `wordmark-on-dark.png`, `icons/apple-touch-icon.png|.svg`, `icons/favicon-16/32.png`, `icons/favicon.svg`, `icons/icon.svg`, `icons/icon-maskable.svg` | `git grep` po `app/`, `lib/`, `public/manifest.json`, `public/sw.js` nic nie znajduje (manifest i `sw.js` używają `icon-192/512`, `icon-maskable-192/512`, `wordmark-on-*.svg`, `badge-72`) | **świadomie zostawione:** to źródłowe grafiki (SVG/PNG) do regeneracji ikon, a nie artefakty buildu. Usuwać dopiero, gdy nikt nie będzie już zmieniał brandingu. **Aktualizacja 2026-12-28:** `icons/icon.svg` jest w użyciu (znak zastępczy w `LogoDruzyny` i miniatura w `PWAInstallPrompt`), a cały komplet ikon (SVG + PNG + `apple-icon.png` + `favicon.ico`) odtwarza `node scripts/generate-icons.mjs`; `badge-72.png` ma osobny `scripts/generate-badge-72.mjs` i generator ikon go nie dotyka |
| Trzy rodziny wordmarka w `public/` (2026-12-09): `wordmark-on-dark/light.svg` i `wordmark-transparent-*.png` = **lekka, szeroka** odmiana (źródło ikon PWA), `wordmark-bold.svg` = odmiana z UI, generowana z Intera 900 | `lib/start-splash.test.ts` porównuje `d`-path komponentu z `wordmark-bold.svg`; nikt nie pobiera go w runtime (splash ma krzywe w HTML) | **świadome:** UI potrzebuje grubego napisu (zgłoszenie: „logo ładowania ma mieć taką czcionkę jak pierwszy screen”), a ikon nie ma sensu przeliczać. Plik `-bold` jest generowany — nie edytuj go ręcznie, użyj `scripts/generate-wordmark.mjs` |
| `docs/poprawki-2026-12-06.pdf/html`, `docs/raport-*.pdf/html` | pliki generowane skryptami | **zaakceptowane:** to snapshoty z konkretnej daty (mają baner „zapis historyczny”), nie dokumentacja żywa — nie aktualizują się same i nie powinny |
| `README.md` miesza opis startera Supabase z dokumentacją produktu | pierwsze 110 linii | mylące dla nowej osoby; ten zestaw dokumentów jest źródłem prawdy |

## 7. Jak powstał ten audyt

Sprawdzone bezpośrednio w repo (commit `8d6c1c9`):

```bash
npm test                                   # 22 pliki / 237 testów, zielone
git status --short                         # czysto (przed dodaniem docs/)
# porównanie wywołań RPC z definicjami w migracjach — przed naprawą:
rg "zapisz_obecnosc|get_treningi_z_frekwencja|log_audit" app lib
rg "zapisz_obecnosc|get_treningi_z_frekwencja|log_audit" supabase/migrations
# po naprawie:
Get-ChildItem supabase/migrations -Filter *.sql | Measure-Object    # 11 plików
```

Stan żywej bazy sprawdzono w zakresie potrzebnym do §1: `pg_get_functiondef`,
`prosecdef`, `proconfig`, ACL i nazwy parametrów trzech RPC (odczyt 2026-12-08).
Poza tym **nie** weryfikowano: konfiguracji Vercela i Sentry — te wymagają
dostępu do paneli. W środowisku audytu nie było Dockera, więc
`supabase db reset --local` z nową migracją **nie został wykonany** — dowodem
kompilacji w Postgresie jest dopiero `npm run dev:local -- -Reset` (§2).

## 8. Sugerowana kolejność napraw

1. ~~Domknąć RPC migracją (§1)~~ — **zrobione** (`20261208120000`, ciała
   zweryfikowane z produkcją 2026-12-08, wersja oznaczona na produkcji przez
   `migration repair`). Utwardzenia ACL/`search_path`, które przez to nie
   weszły na produkcję, domknęła `20261208180000_utwardzenie_rpc.sql` —
   **wdrożona 2026-12-08** (`db push --linked`, drift 12/12, ACL sprawdzone
   behawioralnie: `anon` → `401/42501`). Zostało: `db reset` na maszynie
   z Dockerem (dowód, że pliki składają się od zera) i spojrzenie w
   Dashboard → Advisors → Security.
2. ~~Naprawić `dev-local.ps1` (§2)~~ — **zrobione**; ograniczenie testu opisuje §2.
3. ~~Uporządkować `README.md` i oznaczyć notatkę jako historyczną (§3)~~ —
   **zrobione**: bannery „zapis historyczny” w `docs/notatka-2026-12-06.md`
   i `docs/wdrozenie-push.md` oraz odnośnik w `README.md`; `docs/dokumentacja/README.md`
   wymieniał oba te pliki jako historyczne już wcześniej.
4. Usunąć albo udokumentować martwe elementy schematu (§4) — decyzja produktowa.
5. Scalić akcje profilu (§5).
6. Posprzątać nieużywane obrazki i wygenerowane PDF-y (§6).
## 9. Dokumenty prawne — wersja 1.1 (2026-12-10)

**Waga: średnia; teksty poprawione, zostały decyzje i papiery po stronie prawno-organizacyjnej.**

`/regulamin` i `/prywatnosc` opisywały wyłącznie trenera i nie miały pokrycia
w module opiekuna ani w kanale e-mail (Resend). Wersja 1.1 domyka to, co dało
się domknąć w kodzie i tekście:

| Obszar | Co było | Co jest |
| --- | --- | --- |
| Role | brak definicji opiekuna | definicje Trener / Opiekun / Kadra / Zaproszenie / Link zaproszenia; rozdział o zaproszeniach (§5) i o dostępie opiekuna (§6) |
| Zaproszenia | brak w dokumencie | token jednorazowy, ważność 7 dni, cofanie, obowiązek przekazania linku tylko adresatowi, brak weryfikacji numeru przez Operatora, zamaskowany numer na stronie zaproszenia |
| Dane w polityce | tylko trener i zawodnicy | dane konta (w tym metoda logowania i akceptacja dokumentów), dane opiekuna, dane zaproszeń (skrót SHA-256), dane techniczne i subskrypcje push |
| Cele | brak celu „zaproszenia” | „Zaproszenia i powiadomienia” (art. 6 ust. 1 lit. b i f) obok usługi, zgody, interesu i obowiązków prawnych |
| Retencja | ogólne „do usunięcia” | 7 dni ważności linku, 30 dni na usunięcie nieprzyjętych, 12 miesięcy dla przyjętych — spójne z cronem `/api/cron/czyszczenie-zaproszen` |
| Odbiorcy | Resend bez pełnej nazwy, brak Google | Supabase, Vercel (`fra1`), Plus Five Five, Inc. (Resend), Google Ireland Ltd., Sentry, dostawcy push; klauzula SCC |
| Wersje zgód | `'1.0'` zaszyte w trzech miejscach | `lib/consents-version.ts` = `1.1`; rejestracja i akceptacja zaproszenia biorą wersję z jednego modułu |

**Czego celowo nie zmieniono w kodzie:** `ensureConsentRecord()` nadal dopisuje
brakujący wiersz w `user_consents`, ale **nie** porównuje wersji — użytkownicy,
którzy zaakceptowali 1.0, nie dostaną ponownego okna zgody. To świadoma decyzja
na tę zmianę: dokumenty wchodzą w życie 24 grudnia 2026 z 14-dniowym
wyprzedzeniem (regulamin §14.2, polityka pkt 10.2), a dalsze korzystanie oznacza
akceptację. Wymuszone okno zgody to osobna funkcja (banner + porównanie wersji
w `ensureConsentRecord`), nie skutek uboczny zmiany tekstu.

**Dowód zgody opiekuna na dane dziecka** to dziś łańcuch trzech faktów, nie
osobna tabela: `druzyna_zaproszenia.accepted_at` (kiedy przyjęto zaproszenie),
`zawodnik_opiekunowie.created_at` (kiedy konto połączono z kartą) oraz
`user_consents` (`accepted_at` + wersje dokumentów). Polityka (pkt 4) opisuje
dokładnie ten mechanizm. Osobny wiersz zgody „na konkretne dziecko” wymaga
migracji i nie został dopisany.

**Do zrobienia poza kodem (nie da się tego załatwić commitem):**

1. umowa powierzenia (DPA) i SCC z Resend — polityka pkt 6 obiecuje SCC dla
   przekazań poza EOG,
2. wpis Resenda, Google i Sentry do rejestru czynności przetwarzania,
3. decyzja, czy potrzebna jest DPIA (dane dzieci + nowy podmiot przetwarzający),
4. potwierdzenie przez prawnika modelu z pkt 1 polityki: Administrator prowadzi
   konta, a dane zawodników przetwarza na polecenie Trenera/klubu (art. 28),
5. wysłanie informacji o zmianie dokumentów (14 dni przed 24 grudnia 2026).

## 10. Bramki bazowe CI są na `main` pomijane — brak sekretu `SUPABASE_DB_URL`

Stan na 2026-12-10. W ustawieniach repozytorium są tylko trzy sekrety Vercela
(`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`); nie ma ani
`SUPABASE_DB_URL`, ani pary `NEXT_PUBLIC_SUPABASE_URL` +
`SUPABASE_SERVICE_ROLE_KEY`, której wymaga E2E.

Skutki (wszystkie „ciche”, bo dokumentacja w
[`07-testy-i-jakosc.md`](07-testy-i-jakosc.md) opisuje je jako *świadomą*
tolerancję dla forków):

| Co | Zachowanie bez sekretu |
| --- | --- |
| `npm run check:migrations:drift` | `exit 0` + warning „Bramka migracji pominięta” — **drift repo↔baza nie jest sprawdzany** |
| `npm run types:check` | `exit 0` + warning — typy bazy nie są porównywane z żywym schematem |
| `npm run db:lint` | `exit 0` — `plpgsql_check` nie patrzy na ciała funkcji |
| `E2E` (workflow) | warning + podsumowanie „E2E pominięte”, 0 testów |
| `db-migrate.yml` | **pada** na kroku „Wybierz bazę docelową” (`Brak sekretu SUPABASE_DB_URL`) — czyli migracje nie mają jak wejść przez CI |

Zielony `CI` na `main` nie oznacza więc, że baza zgadza się z repo. Migracje
wchodziły tam ręcznie (np. `20261208200000_zaproszenia_numer_jako_kanal`
jest w bazie — kolumna `druzyna_zaproszenia.telefon` istnieje — a wpis
w historii migracji mógł nie powstać).

**Stan na 2026-12-10:** migracja `20261210120000_obecnosc_updated_at`
weszła na produkcję **ręcznie** (SQL Editor), bo CI nie ma czym się połączyć.
Sprawdzone zapytaniem do PostgREST i testem zapisu na tymczasowym wierszu
(usuniętym po teście):

| Sprawdzenie | Wynik |
| --- | --- |
| `select id,created_at,updated_at from obecnosc limit 1` | `200`, kolumna istnieje |
| backfill `created_at` → `updated_at` | zgodne we wszystkich starych wierszach |
| INSERT bez `updated_at` | `updated_at = created_at` (default `now()`) |
| UPDATE statusu (trigger `obecnosc_znacznik_zapisu`) | `created_at` bez zmian, `updated_at` nowszy — trigger działa |

**Rozjazd domknięty 2026-12-11.** Schemat był w bazie, brakowało tylko wpisu
w historii — czyli rozjazd był *wyłącznie* w `supabase_migrations`. Weryfikacja
przed naprawą (Management API → `/database/query`, samo `SELECT`):

| Co sprawdzono | Wynik |
| --- | --- |
| `information_schema.columns` dla `obecnosc.updated_at` | `timestamptz`, `NOT NULL`, default `now()` |
| `pg_trigger` dla `public.obecnosc` | `obecnosc_znacznik_zapisu`, `BEFORE UPDATE … FOR EACH ROW` |
| funkcja triggerowa | `obecnosc_znacznik_zapisu()`, `prosecdef = false`, `proconfig = search_path=""` |
| `supabase migration list --linked` | `20261210120000` obecne lokalnie, puste zdalnie |

Naprawa (2026-12-11): `npx supabase migration repair --status applied 20261210120000 --linked`.
Po niej `npm run check:migrations:drift` → **14 plików w repo = 14 w bazie, exit 0**.

Kolejność ma znaczenie: `repair` **nie** wykonuje SQL, tylko dopisuje wersję do
historii — wolno go użyć dopiero po potwierdzeniu, że kolumna, funkcja i trigger
naprawdę są w bazie. Gdyby ich nie było, poprawną akcją jest `db push`, nie
`repair`.

**Do zrobienia (poza kodem):**

1. Settings → Secrets and variables → Actions → dodać `SUPABASE_DB_URL`
   (connection string z hasłem bazy; pooler lub direct) — ożywia obie bramki
   i `db-migrate.yml`,
2. dodać `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY` — ożywia E2E,
3. ~~jeśli migracja weszła „z SQL Editora”, wyrównać historię~~
   — **zrobione 2026-12-11** dla `20261210120000` (patrz akapit wyżej);
   dla kolejnych: najpierw potwierdź schemat w bazie, potem
   `npx supabase migration repair --status applied <wersja> --linked`.

## 11. Dane testowe w produkcji — fikcyjni zawodnicy (2026-12-11)

Do drużyny **KS Wielopole 2014** (`1c32db4f-9439-4041-ad8c-e708e42ab427`)
dopisano 10 fikcyjnych zawodników, żeby trener mógł zobaczyć listę obecności
na realnej drużynie, a nie tylko na koncie demo. Skrypt:
`scripts/dodaj-fikcyjnych-zawodnikow.mjs` (service-role z `.env.local`).

| Zawodnik | Pozycja | Numer |
| --- | --- | --- |
| Adam Wiśniewski | Bramkarz | 1 |
| Bartek Lewandowski | Obrońca | 4 |
| Cezary Mazur | Obrońca | 5 |
| Dawid Krawczyk | Obrońca | 6 |
| Emil Sikora | Pomocnik | 7 |
| Filip Dąbrowski | Pomocnik | 8 |
| Hubert Zieliński | Napastnik | 9 |
| Gracjan Piotrowski | Pomocnik | 10 |
| Igor Kamiński | Napastnik | 11 |
| Kacper Szymański | Pomocnik | 14 |

Skrypt jest **idempotentny** (drugie uruchomienie nic nie doda), pomija
zajęte numery (dodałby zawodnika bez numeru) i ma tryb `--dry-run`.
Każdy wiersz ma `notatki = 'Zawodnik fikcyjny — dodany do testów'`, więc
sprzątanie jest jednoznaczne:

```sql
delete from public.zawodnicy
where druzyna_id = '1c32db4f-9439-4041-ad8c-e708e42ab427'
  and notatki = 'Zawodnik fikcyjny — dodany do testów';
```

Uwaga: jeśli do tych zawodników zdąży ktoś zapisać obecność, wiersze
w `obecnosc` / `deklaracje_obecnosci` znikną razem z nimi (klucze obce
`on delete cascade`) — to dane testowe, nie historia klubu.



