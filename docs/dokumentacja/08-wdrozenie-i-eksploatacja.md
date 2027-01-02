# 08 — Wdrożenie i eksploatacja

## 1. Środowiska

| Środowisko | Aplikacja | Baza | Uwagi |
| --- | --- | --- | --- |
| lokalne | `npm run dev` (localhost:3000) | Supabase w chmurze **albo** lokalny Docker | `.env.local`; lokalny Supabase nie dotyka danych z chmury |
| Preview | deploy Vercela z PR | ten sam projekt Supabase co produkcja | wymaga tych samych zmiennych (zwłaszcza pary VAPID) |
| Production | `www.talentapp.pl`, region `fra1` | projekt Supabase `trener` | auto-deploy z `main` po zielonym CI |

Ważne: produkcja i preview dzielą **jedną** bazę i **jedną** parę VAPID.
Subskrypcja push zapisana w preview nie zadziała z innym kluczem, a migracja
wgrana „tylko na preview” tak naprawdę zmienia produkcję.

## 2. Konfiguracja Vercela

`vercel.json`:

```json
{
  "buildCommand": "npm run build",
  "installCommand": "npm install",
  "framework": "nextjs",
  "regions": ["fra1"],
  "crons": [
    { "path": "/api/cron/reset-demo", "schedule": "0 4 * * *" },
    { "path": "/api/cron/czyszczenie-zaproszen", "schedule": "30 4 * * *" }
  ]
}
```

Dwa crony, dwa różne powody: `reset-demo` odtwarza konto demonstracyjne,
a `czyszczenie-zaproszen` realizuje retencję z Polityki prywatności (pkt 5) —
usuwa zaproszenia nieprzyjęte 30 dni po wygaśnięciu i przyjęte po 12 miesiącach
(`lib/retencja-zaproszen-serwer.ts`). Oba wymagają `CRON_SECRET` w nagłówku
`Authorization: Bearer …`; bez niego endpoint odpowiada `503`, a z błędnym
sekretem `401`.

### Warmup funkcji serverless (cron-job.org)

Po dłuższym uśpieniu projektu na Vercelu pierwsze wejście trenera/rodzica płaci
za zimny start funkcji + TLS do Supabase (`307` na logowanie, potem pełny render).
Zewnętrzny cron co 5–10 minut (7:00–21:00) budzi funkcję i bazę **bez sesji**:

- zmienna w Vercelu: `WARMUP_SECRET` (Settings → Environment Variables,
  **Production**; wartość losowa, np. 32+ znaki),
- cron-job.org: metoda `GET`, adres `https://www.talentapp.pl/dashboard`
  (drugi wpis: `https://www.talentapp.pl/rodzic`), interwał co 5–10 min,
  okno 07:00–21:00, nagłówek `x-warmup-key: <WARMUP_SECRET>`,
- bramka (`lib/warmup.ts` + `lib/supabase/proxy.ts`): tylko `GET`/`HEAD` na
  `/dashboard` albo `/rodzic`, porównanie stałoczasowe (`crypto.timingSafeEqual`)
  po sprawdzeniu długości buforów; brak `WARMUP_SECRET` = warmup wyłączony
  (fail-closed). `proxy.ts` usuwa przychodzący nagłówek wewnętrzny
  `x-talent-warmup` (ochrona przed spoofingiem) i ustawia go dopiero po
  weryfikacji klucza; wtedy nie woła `getClaims()` i nie robi `307`,
- w trybie warmup layouty `(app)`/`(rodzic)` nie czytają sesji ani danych,
  a strony `/dashboard` i `/rodzic` wykonują jedno minimalne zapytanie do bazy
  (`head: true` + `limit(1)`, `lib/warmup-baza.ts`) i zwracają `<div
  data-warmup="ok">ok</div>` (`force-dynamic`, zero danych konta, zero ciasteczek sesji),
- bez poprawnego klucza odpowiedź jest taka jak dla anonimowego użytkownika
  (`307` na `/auth/login`) — autoryzacja zwykłych użytkowników bez zmian,
- gdy cron dostaje `307` na `/rodzic` (zamiast `200`), sprawdź po kolei:
  nagłówek `x-warmup-key` jest włączony w cron-job.org, wartość
  `WARMUP_SECRET` w Vercelu (Production) jest ta sama co w cronie, a wdrożony
  deploy zawiera `/rodzic` w `TRASY_WARMUP` — cały kontrakt (oba adresy,
  `200`/`307`, fail-closed) pilnuje `lib/supabase/proxy.test.ts`.

### `/start` — hint panelu rodzica

`/start` (statyczny splash PWA) czyta nieczułe ciasteczko `talent_last_panel`
(`/rodzic` albo `/dashboard`, `Path=/`, `SameSite=Lax`, bez `HttpOnly`),
zapisywane po stronie klienta przez `components/ZapiszOstatniPanel.tsx` w obu
layoutach i czyszczone przy wylogowaniu (`lib/auth-akcje.ts`). Rodzic trafia
wtedy prosto na `/rodzic`, zamiast płacić za `307 /dashboard → /rodzic`.
To wyłącznie podpowiedź UX — uprawnienia egzekwuje serwer i RLS; `public/sw.js`
zostaje bez zmian poza wersją cache (obecnie `talent-static-v21`; te same
kontrakty `redirect: 'manual'`, `navigationPreload` i ochrona przed `304`/RSC).

Kolejność przy zmianie zmiennych:

1. dodaj zmienną w Vercelu (**Production** i **Preview**),
2. zrób redeploy (`vercel --prod`) — `NEXT_PUBLIC_*` jest wkompilowane w bundle,
3. dopiero potem testuj na urządzeniu.

Czego **nie** robić: „Redeploy” na starym wdrożeniu — przebuduje stary commit
i rozjedzie historię. Cofnięcie to `vercel rollback` albo `git revert` + push.

## 3. Deploy

```
git push main
   → CI (lint, testy, tsc, build, budżet, migracje, typy)
   → Deploy (Vercel) [workflow_run po sukcesie CI]
   → vercel deploy --prod --archive=tgz
   → alias www.talentapp.pl
```

- Sekrety GitHuba: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
- Bez nich job kończy się `notice`, a deploy zostaje ręczny: `vercel --prod`.
- Deploy bez czekania na CI: `vercel --prod`.
- Rollback: `vercel rollback` (alias na poprzedni deployment). Trwałe cofnięcie:
  `git revert <hash>` + push.
- Uwaga z praktyki: w koncie są dwa projekty — `talent` (produkcja) i
  `talent-v2` (nieużywany). Zmienne i deploye dotyczą wyłącznie `talent`.

### 3.1. Domena bywa przypięta do starego wdrożenia — sprawdzaj po deployu

`vercel deploy --prod` tworzy nowy deployment produkcyjny, ale **nie gwarantuje**,
że `www.talentapp.pl` na niego wskazuje. 2026-12-08 okazało się, że domena
serwowała commit `36778a6` („perf(start): leniwy Sentry…”), choć na koncie było
już kilka nowszych wdrożeń produkcyjnych — czyli push przechodził, CI było
zielone, a użytkownicy widzieli stary build. Objaw: nowa trasa daje 307/404,
a `Set-Cookie: device=…` (nasz `proxy.ts`) dowodzi, że to nasz kod.

Diagnoza i naprawa:

```powershell
vercel alias ls                 # co naprawdę wskazuje www.talentapp.pl
vercel promote https://talent-<hash>-<konto>.vercel.app
vercel alias set https://talent-<hash>-<konto>.vercel.app www.talentapp.pl
```

`vercel promote` ustawia deployment jako bieżącą produkcję (i zdejmuje ewentualne
przypięcie z rollbacku), a `alias set` poprawia ręczne aliasy. Po deployu
sprawdź to jednym żądaniem — nowa trasa musi odpowiadać 200:

```powershell
curl.exe -sS -o NUL -D - https://www.talentapp.pl/instalacja    # HTTP/1.1 200
```

## 4. Migracje na produkcję

```powershell
npx supabase link --project-ref <ref>
npx supabase migration list          # porównanie lokalnie ↔ zdalnie
npx supabase db push                 # wgrywa brakujące pliki
npm run types:db                     # świeże typy → commit
```

Alternatywa bez lokalnego hasła: **Actions → Migracje DB → Run workflow**,
wybierz `production` i wpisz `APPLIKUJ`. Workflow pokazuje historię przed
i po, a na końcu przypomina o ponownym CI (bramka dryfu).

Zasady:

- migracja jest addytywna i idempotentna,
- **najpierw** baza, **potem** kod, który z niej korzysta (albo jedno i drugie
  w jednym PR, ale `db push` przed merge),
- `check:migrations:drift` na `main` wyłapie kod wyprzedzający bazę,
- `npm run types:check` wyłapie typy starsze niż schemat,
- rollback migracji planuj osobno — `drop` bywa nieodwracalny.

## 5. Powiadomienia push — operacje

Łańcuch:

```
PushToggle (klient) → zapiszSubskrypcje (akcja) → push_subscriptions (RLS)
rodzic: ustawDeklaracje → after() → powiadomKadreOZgloszeniu
   → lib/push.ts (VAPID, TTL 12 h) → push service → public/sw.js
   → klik → /kalendarz/{id}/obecnosc
```

Konfiguracja:

```bash
npx web-push generate-vapid-keys
# NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY → Vercel (Production + Preview) i .env.local
```

Diagnostyka:

| Log | Znaczenie | Działanie |
| --- | --- | --- |
| `[push] nie udało się pobrać subskrypcji` | odczyt `push_subscriptions` padł | sprawdź `SUPABASE_SERVICE_ROLE_KEY` i bazę; Sentry `etap:odczyt-subskrypcji` |
| `[push] błąd wysyłki: 401` | para VAPID nie pasuje do subskrypcji | użytkownik musi raz „Wyłącz → Włącz” |
| `[push] błąd wysyłki: 403` | push service odrzucił nadawcę | sprawdź `VAPID_SUBJECT` |
| `[push] błąd wysyłki: 413` | payload > 4 KB | skróć `body` w `lib/powiadomienia-tresci.ts` |
| `[push] błąd wysyłki: 429` | rate-limit usługi push | odczekaj; sprawdź deduplikację |
| brak wpisu, 404/410 | subskrypcja wygasła | normalne — `lib/push.ts` usuwa wiersz |
| `[powiadomienia] zgłoszenie:` | wyjątek w `powiadomKadreOZgloszeniu` | deklaracja jest w bazie, push nie poszedł |

Weryfikacja w bazie:

```sql
select user_id, created_at, last_used_at, user_agent
from public.push_subscriptions
order by created_at desc
limit 20;
```

Świeży `last_used_at` = wiadomość dotarła do usługi push.

Warunek każdego testu push: **świeży service worker**. `sw.js` nie ma
`skipWaiting()` w `install`, więc po deployu trzeba kliknąć „Odśwież”
w toaście (albo zamknąć wszystkie okna PWA). Cache: `talent-static-v21`.

## 6. Sentry (opcjonalnie)

1. Projekt Next.js w Sentry (plan Developer wystarcza).
2. `NEXT_PUBLIC_SENTRY_DSN` do Vercela (Production **i** Preview) oraz
   `.env.local`.
3. `vercel --prod` — bez przebudowy DSN nie trafi do bundle'a.
4. Opcjonalnie `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`
   (scope `project:releases`) — czytelne stack trace'y i upload source map.
5. Weryfikacja: „Send a test event” w Sentry, potem test pusha (brak wpisów =
   push działa czysto).

Co jest raportowane: błędy odczytu/wysyłki push (`obszar:push`, `etap:*`),
wyjątki w przepływie zgłoszenia (`obszar:powiadomienia`), metryki Web Vitals
tylko „poor”. Czego **nie** raportujemy: 404/410, dane osobowe (`dataCollection`
wyłącza `userInfo`, cookies, nagłówki, query i ciała żądań), session replaye
(0), pełne transakcje (traces 0,1 serwer / 0,05 klient).

## 7. Demo

- Konto demo: `DEMO_ACCOUNT_EMAIL` (domyślnie `demo@example.com`),
  `app_metadata.is_demo = true`, `demo_config` wskazuje `user_id`.
- Pierwsze wejście na `/demo` tworzy konto i fikcyjną drużynę, jeśli ich nie ma.
- Cron `0 4 * * *` (04:00 UTC) woła `/api/cron/reset-demo` z
  `Authorization: Bearer <CRON_SECRET>`; funkcja odtwarza dane przez
  `reset_demo_data()`.
- Konto demo: push zablokowany, nie można go usunąć, przełączenie sesji wymaga
  potwierdzenia (`confirmSwitch`).
- Wymagany `SUPABASE_SERVICE_ROLE_KEY`; bez niego `/demo` zwróci błąd.

## 8. Kopia zapasowa i usuwanie danych

- **Backup JSON**: `/ustawienia` → „Dane i prywatność” → „Pobierz kopię zapasową
  (JSON)” → `GET /api/export/backup` (sekcja przeniesiona z `/profil`, który
  jest teraz przekierowaniem).
  Plik zawiera drużyny użytkownika z zawodnikami, treningami i obecnościami.
  To eksport „jeden do jednego”, bez importu — służy do archiwizacji.
- **Usunięcie konta**: `/ustawienia` (albo `/rodzic/ustawienia`) →
  potwierdzenie →
  `usunKonto()` usuwa logo z Storage, potem `auth.admin.deleteUser`, czyści
  cookie i wylogowuje. Kaskada FK usuwa drużyny, zawodników, treningi,
  obecności, deklaracje i subskrypcje push.
- **RODO**: zgody w `user_consents` (wersje 1.0), polityka i regulamin jako
  statyczne strony `/prywatnosc` i `/regulamin`.

## 9. Storage i nagłówki

| Element | Wartość |
| --- | --- |
| Bucket | `club-logos`, publiczny |
| Limit pliku | 2 MB (`application` waliduje też rozmiar) |
| Formaty | PNG, JPG, WEBP |
| Ścieżka | `<druzyna_id>/logo.<ext>`; stare pliki usuwane przed uploadem |
| URL | publiczny + `?t=<timestamp>` (cache-busting po zmianie) |
| Polityki | insert/update/delete tylko dla admina drużyny; odczyt publiczny |

Nagłówki (`next.config.ts`):

- `/` → `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`
- `/fonts/*` → `max-age=31536000, immutable`
- `/sw.js` → `max-age=0, must-revalidate` + `Service-Worker-Allowed: /`
- reszta → HSTS (2 lata, preload), `X-Frame-Options: SAMEORIGIN`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`,
  `Cross-Origin-Opener-Policy: same-origin`,
  `Content-Security-Policy-Report-Only` (treść z `lib/csp.ts`; tryb raportujący —
  egzekwowanie wymaga nonce, a landing jest statycznym HTML-em)

## 10. Playbook awarii

| Objaw | Pierwsze kroki |
| --- | --- |
| 500 na wszystkich ekranach po deployu | sprawdź logi funkcji w Vercelu; `vercel rollback`, jeśli błąd oczywisty |
| „Brak dostępu” / puste listy po migracji | czy migracja wgrano? `supabase migration list`; sprawdź polityki RLS |
| `42704` przy przyjmowaniu zaproszenia | brakuje migracji `20261206140000`; wgraj ją |
| `42P01` (brak tabeli) | kod wyprzedził bazę; `db push` |
| Push nie wychodzi | `vercel env ls` (VAPID), logi `[push]`, `last_used_at` w bazie |
| Push wychodzi, ale nie widać | stary SW (kliknij „Odśwież”), iOS bez instalacji PWA, zgoda zablokowana |
| Po kliknięciu ikony PWA widać surowy lot RSC (`:HL[…]`, `1:[["children",…`) zamiast splashu | cache service workera zatruty payloadem RSC pod kluczem `/start` — w `public/sw.js` podbij `CACHE_NAME` (kasuje stary cache w `activate`) i przeładuj PWA („Odśwież” w toaście albo zamknij wszystkie okna). Strażnik: `lib/sw-start-tylko-html.test.ts` |
| `403 One-time token not found` / dwa `POST /verify` w tej samej sekundzie | skaner poczty albo podwójne kliknięcie zużyły token; od 2026-12-13 link z maila otwiera ekran z przyciskiem (`/auth/confirm`), a token zużywa dopiero `POST /auth/confirm/verify`; drugi strzał z istniejącą sesją kończy się sukcesem. Sprawdź, czy wdrożony `sw.js` ma bypass `/auth/*` na początku `fetch` i `CACHE_NAME = talent-static-v19` |
| `flow_state_not_found` po powrocie z Google | ciasteczko PKCE `code_verifier` nie dotarło do `/auth/callback` (inny host albo inna przeglądarka). Od teraz: `proxy.ts` + `next.config.ts` sprowadzają `talentapp.pl` → `www.talentapp.pl` (308) **przed** startem loginu, `redirectTo` liczy się z `window.location.origin`, przycisk Google blokuje dwuklik (`useRef`), a drugie żądanie z tym samym `code` przy aktywnej sesji kończy się sukcesem zamiast ekranu błędu (`lib/auth/callback-oauth.ts`). Sprawdź wdrożony `sw.js` (`talent-static-v19`) i czy w Supabase URL Configuration jest tylko `https://www.talentapp.pl/**` |
| Rodzic po potwierdzeniu e-maila trafia na pusty `/dashboard` | brak `next` w linku — sprawdź szablon „Confirm signup” w Supabase i ciasteczko `pending_invite_next`; strażnicy: `lib/auth/potwierdzenie-email.test.ts`, `lib/auth/confirm-transport.test.ts` |

| Mail z zaproszeniem nie wychodzi | `vercel env ls` (`RESEND_API_KEY`, `EMAIL_FROM`), logi `[email]`; `422` = domena niezweryfikowana w Resendzie (SPF/DKIM); brak wpisu w logach = klucza nie ma, a karta i tak pokazała notkę — wyślij link ręcznie |
| Demo nie działa | brak `SUPABASE_SERVICE_ROLE_KEY` lub `CRON_SECRET`; sprawdź `demo_config` |
| `types:check` czerwony | `npm run types:db` i commit |
| E2E czerwone, unit zielone | najczęściej zmiana UI/tekstu lub brak fixture; uruchom spec lokalnie z `--debug` |
| Budget czerwony | `npm run analyze`, sprawdź nowy import klienta |

## 11. Checklista wdrożenia zmiany

1. `npm run lint && npm test && npx tsc --noEmit`
2. `npm run build && npm run check:budget`
3. migracja? `check:migrations` + `db push` + `types:db` + commit typów
4. UI? `npm run test:e2e` (lub odpowiedni spec)
5. nowa zmienna? Vercel (Production + Preview) → redeploy → test
6. push? wygeneruj/utrzymaj tę samą parę VAPID, przetestuj na desktopie,
   Androidzie i iPhone z ekranu początkowego
7. mail? domena w Resendzie zweryfikowana (SPF + DKIM), `RESEND_API_KEY` +
   `EMAIL_FROM` w Vercelu, test zaproszeniem na własną skrzynkę
8. merge do `main` → CI → auto-deploy → sprawdź `www.talentapp.pl`
9. rollback plan: `vercel rollback` + `git revert` (bez „Redeploy” starego)
