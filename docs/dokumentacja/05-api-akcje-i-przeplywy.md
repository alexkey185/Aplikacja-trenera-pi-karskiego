# 05 — API, akcje serwerowe i przepływy

Aplikacja nie ma klasycznego REST API dla UI. Zapis odbywa się przez **Server
Actions** (`'use server'`), a route handlery istnieją tylko dla: crona, backupu
JSON, klucza VAPID i subskrypcji push (service worker nie umie wołać akcji).

## 1. Konwencje akcji

Każda akcja mutująca:

1. sprawdza sesję (`getAuthUserId()`, `supabase.auth.getUser()` lub
   `requireTeamRole()`),
2. ustala aktywną drużynę (`getActiveDruzynaId()`), jeśli dotyczy drużyny,
3. waliduje wejście Zod (`parseFormData`, `schema.safeParse`, ręczne sprawdzenie ID),
4. sprawdza limit (`enforceRateLimit` lub `checkRateLimit`),
5. zapisuje przez klienta z cookies (RLS) albo RPC,
6. odświeża widoki (`revalidatePath` / `revalidateKalendarz`) i robi `redirect`
   albo zwraca stan formularza.

Typy stanu: `FormState` (`lib/action-result.ts`) oraz lokalne warianty
(`DeklaracjaState`, `OkresWolnyState`, `ProfilFormState`).
Błędy Supabase tłumaczy `getErrorMessage()` (`lib/errors.ts`).

## 2. Inwentarz Server Actions

### 2.1 Drużyny

| Plik | Akcja | Wejście | Uprawnienia / limit | Efekt |
| --- | --- | --- | --- | --- |
| `app/(app)/actions.ts` | `zmienAktywnaDruzyne(id)` | uuid | zalogowany | cookie `active_druzyna_id`, `revalidatePath('/', 'layout')` |
| `app/(app)/druzyny/nowa/actions.ts` | `dodajDruzyna(formData)` | nazwa, rocznik, kolor | 10/h | INSERT `druzyny`, cookie aktywnej, redirect `/dashboard` |
| `app/(app)/druzyny/[id]/edytuj/actions.ts` | `aktualizujDruzyna(id, formData)` | j.w. | `requireTeamRole(['admin'])` | UPDATE, redirect `/druzyny?toast=druzyna_zapisana` |
| j.w. | `usunDruzyna(formData)` | `id` | `requireTeamRole(['admin'])` | DELETE (kaskada), czyści cookie, redirect |
| `app/(app)/druzyny/[id]/edytuj/member-actions.ts` | `createTeamInvite(druzynaId, email, rola)` | e-mail, `admin`/`trener` | `admin`; 20/h | zaproszenie 7 dni, zwraca `/zaproszenia/<token>` |
| j.w. | `removeTeamCoach`, `removeTeamManager` | `membershipId` | admin; kierownika tylko właściciel | DELETE członkostwa |
| j.w. | `revokeTeamInvite(druzynaId, invitationId)` | uuid | admin; zaproszenie kierownika tylko właściciel | `revoked_at` |

### 2.2 Zawodnicy i opiekunowie

| Plik | Akcja | Uprawnienia / limit | Efekt |
| --- | --- | --- | --- |
| `zawodnicy/nowy/actions.ts` | `dodajZawodnika` | 30/h | INSERT, redirect `/kadra?toast=zawodnik_dodany` |
| `zawodnicy/import/actions.ts` | `importZawodnicy(formData)` | 5/h | parsowanie, deduplikacja, INSERT, redirect z `imported`/`skipped` |
| `zawodnicy/[id]/edytuj/actions.ts` | `aktualizujZawodnika(id, state, formData)` | — | UPDATE, redirect na kartę |
| j.w. | `usunZawodnika(formData)` | — | DELETE (kaskada obecności/deklaracji), redirect `/kadra` |
| `zawodnicy/[id]/opiekun-actions.ts` | `createParentInvite(zawodnikId, { email?, telefon? })` | `admin`/`trener`; 20/h | zaproszenie roli `rodzic` wskazujące zawodnika; e-mail wymusza logowanie na ten adres, sam numer → uprawnia token; przy e-mailu mail z linkiem idzie w `after()` (Resend), a wynik mówi, czy wysyłka jest skonfigurowana |
| j.w. | `revokeParentInvite`, `removePlayerGuardian` | `admin`/`trener` | unieważnienie zaproszenia / odłączenie opiekuna |

### 2.3 Kalendarz i obecności

| Plik | Akcja | Uprawnienia / limit | Efekt |
| --- | --- | --- | --- |
| `kalendarz/nowy/actions.ts` | `dodajTrening` | 60/h | seria + kolizje, INSERT, redirect z toastem |
| `kalendarz/[id]/edytuj/actions.ts` | `aktualizujTrening(id, scope, formData)` | 100/h | UPDATE pojedynczo lub całej serii, kolizje |
| j.w. | `usunTreningZakres(id, scope)` | 50/h | DELETE pojedynczo lub `cykl_id`, zwraca `count` |
| `kalendarz/actions.ts` | `przeniesTrening(id, newDate)` | 100/h | UPDATE `data`, `log_audit` (best effort) |
| `kalendarz/[id]/obecnosc/actions.ts` | `zapiszJednaObecnosc(treningId, zawodnikId, status)` | 200/h | RPC `zapisz_obecnosc`, natychmiastowy zapis |
| j.w. | `usunObecnosc(treningId, zawodnikId)` | 200/h | DELETE wpisu trenera — tap w zaznaczony status cofa go do „Nieodnotowano” (deklaracji rodzica nie rusza) |
| j.w. | `zapiszObecnosc(treningId, formData)` | 200/h | wariant batch (kompatybilność) |
| `kalendarz/okresy-wolne/actions.ts` | `dodajOkresWolny` | 40/h | INSERT jednego wiersza (`zakres=wybrane`) lub po wierszu na drużynę (`zakres=wszystkie`), max 366 dni |
| j.w. | `usunOkresWolny(formData)` | — | DELETE po wszystkich `id` grupy (kilka wierszy = przerwa dla kilku drużyn) |
| `dashboard/actions.ts` | `zapiszWynikLubNotatke(treningId, formData)` | 100/h | UPDATE `notatki` w aktywnej drużynie |

### 2.4 Rodzic

| Plik | Akcja | Uprawnienia / limit | Efekt |
| --- | --- | --- | --- |
| `(rodzic)/rodzic/actions.ts` | `ustawDeklaracje(state, formData)` | opiekun dziecka; 80/h | INSERT/UPDATE/DELETE deklaracji + push do kadry w `after()` |
| j.w. | `usunDeklaracje(state, formData)` | 80/h | DELETE deklaracji |

Walidacje `ustawDeklaracje`: status `obecny`/`nieobecny`, powód **opcjonalny**
(`powodNieobecnosci` — brak i wartość spoza listy → `null`, bo jeden klik ma
przełączać status; wybrany powód trafia potem do wiersza listy obecności
trenera jako „Nieobecny · Choroba”), wydarzenie musi dotyczyć drużyny dziecka,
**przed** rozpoczęciem zajęć. Drugie kliknięcie „obecny” = cofnięcie deklaracji.

### 2.5 Konto, zaproszenia, demo

| Plik | Akcja | Uprawnienia | Efekt |
| --- | --- | --- | --- |
| `lib/auth-akcje.ts` | `wyloguj()` | zalogowany | `signOut`, czyści cookie drużyny, redirect `/auth/login` (zwykłe konto) lub `/` (konto demo) |
| `lib/profil-akcje.ts` | `aktualizujProfil(formData)` | zalogowany | `updateUser` (imię/nazwisko), rewalidacja obu paneli — jedno miejsce zapisu dla `/ustawienia`, `/profil` i `/rodzic/ustawienia` |
| `lib/konto-akcje.ts` | `usunKonto()` | zalogowany, nie demo | usunięcie konta: logo ze Storage + `auth.admin.deleteUser`, czyści cookie drużyny, redirect `/` |
| `app/(app)/profil/logo-actions.ts` | `uploadLogo(druzynaId, formData)` | `requireTeamRole(['admin'])`; 10/h | 2 MB, PNG/JPG/WEBP, Storage + `logo_url?t=` |
| `app/(app)/sezon/actions.ts` | `zapiszWynikMeczu(id, gosp, gosc)` | członek | UPDATE wyniku |
| `app/zaproszenia/[token]/actions.ts` | `acceptTeamInvite(token, state, formData)` | zalogowany | zgoda RODO (jeśli brak), RPC `accept_team_invite`, cookie `active_druzyna_id` = zaproszona drużyna, czyszczenie `pending_invite_next` i `pending_team_invite_token` w metadanych, redirect: kadra (`admin`/`trener`) → `/dashboard`, `rodzic` → `/rodzic` |
| j.w. | `wylogujDoAuthZaproszenia(token, destination, rola, email)` | — | wylogowanie, czyszczenie `active_druzyna_id` i redirect na login/rejestrację z `next=/zaproszenia/<token>`, `rola` i adresem z zaproszenia |
| `app/demo/actions.ts` | `loginAsDemo(formData)` | publiczny | `ensureDemoSeeded`, magic link, cookie drużyny |
| `lib/powiadomienia-akcje.ts` | `zapiszSubskrypcje`, `usunSubskrypcje`, `wyslijPowiadomienieTestowe` | zalogowany, nie demo; 20/h i 5/h | `push_subscriptions`, test push |

## 3. Route handlery (HTTP)

| Metoda i ścieżka | Plik | Autoryzacja | Wejście / wyjście |
| --- | --- | --- | --- |
| `GET /api/cron/reset-demo` | `app/api/cron/reset-demo/route.ts` | `Authorization: Bearer <CRON_SECRET>` | 200 `{success:true}`; 401 bez nagłówka; 503 bez sekretu; 500 po błędzie |
| `GET /api/export/backup` | `app/api/export/backup/route.ts` | sesja (cookies) | JSON z drużynami użytkownika, zawodnikami, treningami i obecnościami; `Content-Disposition: attachment` |
| `GET /api/push/klucz` | `app/api/push/klucz/route.ts` | publiczny | `{publicKey}` lub 503 `{publicKey:null}`; `Cache-Control: no-store` |
| `POST /api/push/subskrypcja` | `app/api/push/subskrypcja/route.ts` | sesja | `{subskrypcja, userAgent}` → ten sam kod co `zapiszSubskrypcje`; 401/400/200 |
| `GET /auth/callback` | `app/auth/callback/route.ts` | publiczny | `code`, `next` → dokładnie jedno `exchangeCodeForSession` → `setAll` na finalnym `NextResponse.redirect` (`Cache-Control: no-store` na każdej odpowiedzi, także na ekranie błędu); błąd wymiany przy aktywnej sesji = sukces, bez sesji → `/auth/error?error=flow_state_not_found&next=…` |
| `POST /auth/confirm/verify` | `app/auth/confirm/verify/route.ts` | publiczny | `token_hash` + `type` **albo** `code`; opcjonalnie `next` + ciasteczko `pending_invite_next` → sesja → redirect 303 (`celPoPotwierdzeniu`); błąd OTP przy istniejącej sesji = sukces |

`/auth/confirm` renderuje ukryte pole `next` **tylko wtedy**, gdy parametr
faktycznie jest w linku. Brak `next` nie jest zamieniany na `/dashboard`, bo
wtedy ciasteczko `pending_invite_next` i `pending_team_invite_token` z metadanych
konta nigdy nie zadziałają (dotyczy klientów poczty obcinających query).
Reset hasła przenosi kontekst przez `/auth/update-password?next=…`.

`export const dynamic = 'force-dynamic'` mają endpointy push (klucz nie może
być cache'owany, subskrypcja zależy od sesji).

## 4. Limity operacji

Wszystkie liczby pochodzą z wywołań `enforceRateLimit` / `checkRateLimit`
(okno 1 h, chyba że zaznaczono inaczej).

| Akcja (klucz w `rate_limits.action`) | Max / h |
| --- | --- |
| `dodajTrening` | 60 |
| `aktualizujTrening` | 100 |
| `usunTreningZakres` | 50 |
| `przeniesTrening` | 100 |
| `zapiszObecnosc` | 200 |
| `zapiszWynikLubNotatke` | 100 |
| `dodajZawodnika` | 30 |
| `importZawodnicy` | 5 |
| `dodajDruzyna` | 10 |
| `dodajOkresWolny` | 40 |
| `ustawDeklaracje`, `usunDeklaracje` | 80 |
| `createTeamInvite`, `createParentInvite` | 20 |
| `uploadLogo` | 10 |
| `pushSubskrypcja` | 20 |
| `pushTest` | 5 |
| `exportBackup` | 5 |
| `loginAsDemo` | 10 |

Identyfikator to `user:<uuid>`. Wyjątkiem jest `loginAsDemo` (publiczna akcja
z `/demo`, użytkownik może nie być zalogowany) — tam identyfikatorem jest
`ip:<pierwszy adres z x-forwarded-for>`. Funkcja `check_rate_limit` jest `SECURITY
DEFINER` i pracuje na `public.rate_limits`; błąd samego sprawdzenia jest
**fail-open** (aplikacja nie blokuje użytkownika z powodu awarii licznika).

## 5. Rewalidacja

| Helper | Odświeża |
| --- | --- |
| `revalidateKalendarz()` | `/` (layout), `/kalendarz`, `/dashboard`, `/statystyki` |
| `revalidatePath('/', 'layout')` | cały layout (zmiana drużyny, profilu, logo) |
| lokalne wywołania | `/kadra`, `/zawodnicy/[id]`, `/rodzic`, `/rodzic/dziecko/[id]`, `/rodzic/kalendarz`, `/sezon`, `/kalendarz/[id]/obecnosc` |

Zasada: rewaliduj **tylko ekrany, które naprawdę się zmieniły**. Np. usunięcie
okresu wolnego nie czyści statystyk, bo one się nie zmieniają.

## 6. Obsługa błędów w akcjach

| Sytuacja | Wzorzec |
| --- | --- |
| Walidacja formularza | zwróć `{error}` lub `{fieldErrors}` i pokaż pod polem |
| Brak sesji | `{error: 'Musisz być zalogowany.'}` lub `redirect('/auth/login')` |
| Brak aktywnej drużyny | `{error: 'Brak aktywnej drużyny.'}` |
| Limit przekroczony | `enforceRateLimit` rzuca `Error` z komunikatem „Spróbuj ponownie za N min.” |
| Kolizja w kalendarzu | `komunikatKolizji()` mówi, co już stoi w kalendarzu |
| Błąd Supabase | `getErrorMessage(error)` — polski komunikat, bez surowego SQL |
| Push nie wyszedł | akcja **nie** zgłasza błędu (best effort); `Sentry.captureException` + `console.error` |

## 7. Jak dodać nową akcję

1. Utwórz `actions.ts` obok trasy, dodaj `'use server'`.
2. Sprawdź sesję i rolę (`requireTeamRole`, jeśli dotyczy konkretnej drużyny).
3. Zwaliduj wejście schematem Zod w `lib/schemas.ts` (nowy schemat + test).
4. Dodaj limit w `enforceRateLimit` (nowy klucz akcji).
5. Zapisuj klientem z cookies; `service_role` tylko jeśli naprawdę musi omijać RLS
   (uzasadnij komentarzem).
6. Zwaliduj logikę biznesową przed zapisem (np. kolizje, zakres dat).
7. `revalidatePath` / `revalidateKalendarz`, potem `redirect` z `?toast=`.
8. Dopisz akcję do tabeli w tym dokumencie.
