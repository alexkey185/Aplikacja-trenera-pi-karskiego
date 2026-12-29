# 02 — Konfiguracja i uruchomienie

## 1. Wymagania

| Narzędzie | Wersja | Do czego |
| --- | --- | --- |
| Node.js | **24.x** (`engines` w `package.json`) | build, testy, skrypty |
| npm | dowolny współczesny (lockfile `package-lock.json`) | instalacja zależności |
| Supabase CLI | 2.122.0 (przypięta w CI) | migracje, typy, lokalna baza |
| Docker Desktop | aktualny | tylko `npm run dev:local` (lokalny Supabase) |
| Git | dowolny | workflow z CI i deployem |

Projekt nie wymaga globalnego `vercel` ani `supabase` — CLI są wołane przez
`npx`/`npm run`, a CI pobiera je w konkretnej wersji.

## 2. Pierwsze uruchomienie (chmura Supabase)

```powershell
npm install
Copy-Item .env.example .env.local
# uzupełnij dwie obowiązkowe zmienne (patrz tabela niżej)
npm run dev
```

Aplikacja wystartuje na `http://localhost:3000`. Jeśli `NEXT_PUBLIC_SUPABASE_URL`
nie jest ustawione, **build przerwie się od razu** (`next.config.ts` rzuca
czytelny błąd) — to celowe, bo inaczej błąd wyskakiwałby dopiero przy zapytaniu.

Minimalna konfiguracja:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable/anon key>
```

Po pierwszym logowaniu zobaczysz `/druzyny/nowa` — konto bez drużyny nie ma
pulpitu.

## 3. Zmienne środowiskowe

Wszystkie zmienne trzymamy w `.env.local` (lokalnie) i w Vercelu
(Production **i** Preview). Wzór z komentarzami: [`.env.example`](../../.env.example).

| Zmienna | Wymagana | Publiczna | Znaczenie |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | tak | tak | adres projektu Supabase; używany też do `remotePatterns` dla obrazów |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | tak | tak | klucz publishable/anon dla klienta i SSR |
| `SUPABASE_SERVICE_ROLE_KEY` | dla demo/push/konta | **nie** | omija RLS: wysyłka push, kontakt trenera, demo, usuwanie konta |
| `DEMO_ACCOUNT_EMAIL` | nie | nie | adres wspólnego konta demo (domyślnie `demo@example.com`) |
| `CRON_SECRET` | dla cronów | nie | `Bearer` wymagany przez `/api/cron/reset-demo` i `/api/cron/czyszczenie-zaproszen` |
| `WARMUP_SECRET` | dla warmupu | **nie** | klucz z nagłówka `x-warmup-key` dla zewnętrznego crona budzącego `/dashboard` i `/rodzic` (`lib/warmup.ts`). Brak zmiennej = warmup wyłączony (fail-closed); porównanie stałoczasowe (`crypto.timingSafeEqual`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | dla push | tak | klucz publiczny VAPID; **wkompilowany w bundle** |
| `VAPID_PRIVATE_KEY` | dla push | **nie** | klucz prywatny VAPID |
| `VAPID_SUBJECT` | nie | nie | kontakt operatora push; fallback `mailto:kontakt@talentapp.pl` |
| `RESEND_API_KEY` | dla maili z zaproszeniem | **nie** | klucz Resend; bez niego zaproszenie zostaje w karcie do skopiowania |
| `EMAIL_FROM` | nie | **nie** | nadawca z domeny zweryfikowanej w Resendzie; fallback `Talent <no-reply@talentapp.pl>` |
| `NEXT_PUBLIC_SENTRY_DSN` | nie | tak | bez niego SDK Sentry w ogóle nie startuje |
| `SENTRY_ORG`, `SENTRY_PROJECT` | nie | nie | czytelne stack trace'y (upload source map) |
| `SENTRY_AUTH_TOKEN` | nie | **nie** | token do uploadu source map (`project:releases`) |
| `NEXT_TELEMETRY_DISABLED` | nie | — | ustawiane w `vercel.json` i CI |

Zasady:

1. **Para VAPID jest stała dla projektu.** Subskrypcji zapisanej przy jednym
   kluczu publicznym nie da się odszyfrować innym kluczem prywatnym.
2. `NEXT_PUBLIC_*` trafia do bundla przy buildzie — zmiana wymaga **redeployu**,
   nie wystarczy „Restart”.
3. Brak VAPID nic nie psuje: `PushToggle` pokazuje „powiadomienia nie są
   skonfigurowane”, a `lib/push.ts` loguje pominięcie.
4. Brak `SUPABASE_SERVICE_ROLE_KEY` wyłącza demo, push i część panelu rodzica
   (kontakt do trenera) — reszta aplikacji działa.
5. Brak `RESEND_API_KEY` niczego nie psuje: zaproszenie powstaje, a karta
   zawodnika pokazuje notkę, że mail nie wyszedł. Domena nadawcy musi być
   zweryfikowana w Resendzie (SPF + DKIM) — bez tego API przyjmie wyłącznie
   adres własny (`onboarding@resend.dev`), więc do rodzica nic nie dotrze.

## 4. Skrypty npm

| Skrypt | Co robi | Kiedy |
| --- | --- | --- |
| `npm run dev` | `next dev --webpack` | codzienna praca |
| `npm run dev:local` | lokalny Supabase (Docker) + `npm run dev` z lokalnymi kluczami | praca bez dotykania chmury |
| `npm run build` | produkcyjny build | przed PR, na Vercelu |
| `npm start` | serwer produkcyjny z `.next` | testy wydajności, E2E na buildzie |
| `npm test` | Vitest (jednorazowo) | przed każdym commitem |
| `npm run test:watch` | Vitest w trybie watch | praca nad `lib/` |
| `npm run test:e2e` | Playwright (sam uruchamia `npm run dev`) | zmiany w UI |
| `npm run test:e2e:ui` | Playwright UI mode | debugowanie testów |
| `npm run test:e2e:report` | otwiera raport HTML | po nieudanym przebiegu |
| `npm run lint` | ESLint (flat config) | przed PR |
| `npm run check:migrations` | statyczna kontrola SQL | przed PR z migracją |
| `npm run check:rpc` | pokrycie `.rpc()`/`.from()` z kodu w migracjach | po dodaniu wywołania do bazy |
| `npm run check:migrations:drift` | repo ↔ historia migracji w bazie | przed merge (wymaga `SUPABASE_DB_URL`) |
| `npm run types:db` | generuje `lib/supabase/database.types.ts` z żywej bazy | po migracji |
| `npm run types:check` | porównuje typy z żywym schematem | w CI |
| `npm run check:budget` | budżet JS klienta (czyta `.next/`) | **po** `npm run build` |
| `npm run analyze` | build z bundle-analyzerem (`ANALYZE=true`) | szukanie przyczyny rozmiaru |
| `npm run perf:landing` | pomiar FCP/LCP/CLS landingu | zmiany w landingu/fontach |
| `npm run perf:start` | start PWA: `/start` → nagłówek, dokumenty, preload (opcjonalnie `APP_EMAIL`/`APP_HASLO`, `BEZ_SW=1`) | zmiany w `sw.js`, `/start`, pulpicie |
| `npm run db:local:reset` | reset lokalnej bazy (migracje + seed) | po zmianie migracji |

## 5. Konfiguracja Supabase (chmura)

1. **Projekt** — PostgreSQL 17, jeden projekt dla produkcji i preview
   (to ważne: para VAPID i historia migracji muszą być wspólne).
2. **Migracje** — zaaplikuj wszystkie pliki z `supabase/migrations`
   (`supabase link --project-ref <ref>`, potem `supabase db push`).
   Jeśli baza już istnieje z ręcznie utworzonym schematem, najpierw
   `supabase migration repair --status applied <wersje>` — procedura w
   [`supabase/README.md`](../../supabase/README.md).
3. **Bucket Storage** — `club-logos`, publiczny, limit 2 MB, dozwolone
   `image/png`, `image/jpeg`, `image/webp`. Polityki: `20261026191549_storage_policies.sql`
   oraz polityki „admin team” w `20261204152000_team_roles_invites_demo.sql`.
4. **Auth** — włącz logowanie e-mail/hasło; dla Google dodaj provider i wpisz
   redirect `https://<domena>/auth/callback`. W lokalnym Supabase potwierdzenia
   e-mail są wyłączone, w chmurze zwykle włączone.
5. **Redirect URLs** — minimum `http://localhost:3000/**` oraz domena
   produkcyjna z `/auth/**` (potwierdzenia, reset hasła, OAuth).
6. **Service role** — skopiuj klucz do `SUPABASE_SERVICE_ROLE_KEY` (Vercel:
   Production i Preview).
7. **Push** — `npx web-push generate-vapid-keys`, para do Vercela i `.env.local`.
8. **Demo** — ustaw `CRON_SECRET` (długi losowy ciąg) i `DEMO_ACCOUNT_EMAIL`.
   Cron Vercela woła `/api/cron/reset-demo` codziennie o 04:00 UTC.

## 6. Praca lokalna z lokalną bazą

```powershell
npm run dev:local
```

Skrypt `scripts/dev-local.ps1`:

- sprawdza Dockera i startuje Supabase w `supabase/.local`,
- jest wersjonowany w repo (wyjątek `!scripts/dev-local.ps1` w `.gitignore`),
- podmienia `project_id` na `moj-trener-local`, żeby nie kolidować z innymi
  projektami na tej maszynie,
- kopiuje **wszystkie** pliki z `supabase/migrations` (i usuwa z `.local`
  kopie, których nie ma już w repo) oraz dokłada migrację z bucketem
  `club-logos`; `seed.sql` zapisuje lokalnie z komentarzem (w repo ten plik
  też istnieje, bo wskazuje go `config.toml` — patrz `09` §6),
- startuje `npm run dev` z kluczami z `supabase status` (nadpisuje `.env.local`
  tylko w tym procesie).

Adresy: aplikacja `http://localhost:3000`, Studio `http://127.0.0.1:54323`,
skrzynka testowa `http://127.0.0.1:54324`, API `http://127.0.0.1:54321`.

Kontrola, czy lokalna baza ma pełną historię migracji:

```powershell
npx supabase migration list --workdir supabase/.local
```

Ręczny wariant, który zawsze działa:

```powershell
npx supabase start
npx supabase db reset --local        # wszystkie migracje od zera
# klucze: npx supabase status -o env
# uruchom Next.js z NEXT_PUBLIC_SUPABASE_URL / KEY z „supabase status”
```

`db reset` na pustej bazie jest testem kompletności migracji — jeśli przechodzi,
nowe środowisko też da się odtworzyć.

## 7. Testy E2E lokalnie

```powershell
npx playwright install chromium
node scripts/create-test-user.mjs     # konto trenera dla testów
npm run test:e2e
```

Playwright sam podnosi `npm run dev` (albo używa już działającego serwera na
porcie 3000), locale `pl-PL`, strefa `Europe/Warsaw`, jeden worker, retry 0.
Wymaga `.env.local` z kluczem service role (fixture'y tworzą i sprzątają dane).

## 8. Typowe problemy

| Objaw | Przyczyna | Rozwiązanie |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL is not set` przy starcie | brak `.env.local` | uzupełnij dwie zmienne publiczne |
| Puste listy mimo danych | aktywna drużyna z cookie należy do innego konta albo RLS nie wpuszcza | przełącz drużynę w TopBarze; sprawdź rolę w `druzyna_czlonkowie` |
| „Brak aktywnej drużyny” przy zapisie | brak cookie `active_druzyna_id` lub brak dostępu | wejdź w `/druzyny` i aktywuj drużynę |
| Push „nie skonfigurowano” | brak pary VAPID w danym środowisku | dodaj klucze **i** przebuduj deploy |
| Push nie dociera na iPhone | brak instalacji PWA | „Dodaj do ekranu początkowego” (iOS 16.4+) |
| Stary service worker po deployu | SW czeka na `SKIP_WAITING` | kliknij „Odśwież” w toaście albo zamknij wszystkie okna PWA |
| `42704 constraint … does not exist` przy zaproszeniu | baza nie ma migracji `20261206140000` | wgraj migracje; kod celowo nie obchodzi tego błędu |
| Migracja w repo, ale nie w bazie | kod wyprzedził bazę | `supabase db push` lub workflow „Migracje DB” |
| `PGRST202 … function not found` po migracji funkcji | PostgREST trzyma starą sygnaturę w cache | migracja `20261208120000` wysyła `NOTIFY pgrst, 'reload schema'`; w razie potrzeby powtórz to w SQL editorze |
| `types:check` czerwony | `database.types.ts` starszy niż schemat | `npm run types:db` i commit |
| `check:budget` dziwne liczby | brak świeżego builda | `npm run build` **przed** `check:budget` |
| E2E w CI pominięte | brak sekretów Supabase w GitHubie | dodaj 3 sekrety (patrz [07](07-testy-i-jakosc.md)) |
