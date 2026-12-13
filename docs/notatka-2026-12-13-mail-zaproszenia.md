# Notatka 2026-12-13 — mail zaproszenia i wyścig `beforeinstallprompt`

## 1. Rejestracja rodzica z maila zaproszenia

### Objaw

Rodzic otwiera `/zaproszenia/<token>`, klika „Utwórz konto”, dostaje maila
potwierdzającego. Po kliknięciu linku w WP Poczcie (Safari) ląduje na
`/dashboard` z „Wybierz drużynę” zamiast na `/zaproszenia/<token>`.

### Przyczyna

`app/auth/sign-up/page.tsx` ustawiał `emailRedirectTo` na
`/auth/callback?next=…`, a produkcja korzysta ze szablonu „Confirm signup”,
który prowadzi do `/auth/confirm?token_hash=…&type=signup` **bez** `next`.
`/auth/confirm` nie znał wariantu z `code` (PKCE), więc domyślnym celem
zostawało `/dashboard`.

### Zmiany w kodzie

| Plik | Zmiana |
| --- | --- |
| `lib/auth/safe-redirect.ts` | `zbudujEmailRedirectTo(origin, next)` → `${origin}/auth/confirm?next=…` po `safeNext()`; `SCIEZKA_POTWIERDZENIA` |
| `lib/auth/cel-po-potwierdzeniu.ts` | nowy moduł: biała lista typów OTP, domyślne cele, wybór `next` → `pending_team_invite_token` → `/dashboard` |
| `app/auth/confirm/page.tsx` | ekran z przyciskiem — GET nie zużywa tokenu; `POST /auth/confirm/verify` obsługuje `token_hash` + `type` **oraz** `code` (`exchangeCodeForSession`); `ensureConsentRecord()` przed redirectem (303) |
| `lib/auth/potwierdzenie-email.ts` | orkiestracja: sesja po błędzie OTP (`getUser()` + retry), fallback ciasteczka, komunikat błędu z `next` i `powod=link` |
| `lib/auth/ciasteczko-zaproszenia.ts` | `pending_invite_next` (30 min, `Path=/`, `SameSite=Lax`), walidacja przez `safeNext()` + 64-hex token |
| `app/auth/sign-up/page.tsx` | `emailRedirectTo` przez `zbudujEmailRedirectTo(window.location.origin, getNextPath())`; link „Masz już konto?” przenosi `next`, `email` i `rola=rodzic` |
| `app/auth/login/page.tsx` | link „Nie masz konta?” przenosi `next`, `email` i `rola=rodzic` |
| `lib/auth/safe-redirect.test.ts` | 11 testów: `safeNext`, `getPendingTeamInvitePath`, `zbudujEmailRedirectTo` |
| `lib/auth/cel-po-potwierdzeniu.test.ts` | 10 testów: typy OTP, domyślne cele, priorytet i fallback zaproszenia |

Kontekst zaproszenia jedzie dwoma kanałami: `?next=` w `emailRedirectTo`
**oraz** `pending_team_invite_token` w metadanych konta. Drugi ratuje sytuację,
gdy szablon maila albo klient poczty obetnie query.

## 2. `beforeinstallprompt` przed hydratacją (Android / Chrome)

### Objaw

Przycisk „Zainstaluj” w karcie PWA i na `/instalacja` nie pojawia się, mimo
spełnionych warunków instalacji.

### Przyczyna

Chrome wysyła `beforeinstallprompt` **zanim** React zamontuje komponenty
klienta. Zdarzenie jest jednorazowe, więc listener podpięty w `useEffect`
słyszał już ciszę.

### Zmiany w kodzie

| Plik | Zmiana |
| --- | --- |
| `app/layout.tsx` | `SKRYPT_INSTALACJI` — pierwszy inline script w `<body>` (obok skryptu motywu, przed `ThemeProvider`): inicjuje `window.__deferredInstallPrompt`, robi `preventDefault()`, zapisuje zdarzenie i emituje `talent:install-prompt-ready`; `appinstalled` czyści zapis i emituje `talent:app-installed` |
| `lib/install-prompt.ts` | typ `BeforeInstallPromptEvent`, rozszerzenie `Window.__deferredInstallPrompt`, magazyn `utworzMagazynPromptu()` i wspólny hook `useInstallPrompt()` (`useSyncExternalStore`) |
| `components/PWAInstallPrompt.tsx` | korzysta z hooka; licznik odwiedzin został w osobnym, lekkim magazynie |
| `app/instalacja/InstalacjaAplikacji.tsx` | korzysta z hooka; brak lokalnych listenerów `beforeinstallprompt`/`appinstalled` |
| `lib/install-prompt.test.ts` | 10 testów: zapis sprzed hydratacji, `talent:install-prompt-ready`, zerowanie po `prompt()`, `appinstalled`, early listener i kolejność skryptów w layoucie, wspólny hook w obu ekranach |

Skrypt stoi w `<body>`, a nie w `<head>`, bo dokumentacja root layoutu Next 16
zabrania ręcznego `<head>` (metadane renderuje Metadata API). Wykonuje się
synchronicznie przy parsowaniu HTML — czyli przed hydratacją, co jest jedynym
wymaganiem funkcjonalnym.

## 3. Wymagana konfiguracja Supabase (panel, nie repo)

`supabase/config.toml` w repozytorium nie definiuje szablonów maili (sekcje
`[auth.email.template.*]` są zakomentowane), więc produkcja korzysta z panelu.

### Authentication → URL Configuration

- **Site URL**: `https://www.talentapp.pl`
- **Redirect URLs** (musi pasować także z query stringiem):
  - `https://www.talentapp.pl/**`
  - `http://localhost:3000/**` (lokalnie)

### Authentication → Email Templates → „Confirm signup”

Wariant A (zalecany — domyślny, zgodny z kodem):

```html
<h2>Potwierdź adres e-mail</h2>
<p>Kliknij, aby dokończyć rejestrację:</p>
<p><a href="{{ .ConfirmationURL }}">Potwierdź e-mail</a></p>
```

Po weryfikacji Supabase wraca na `emailRedirectTo`, czyli
`/auth/confirm?next=…&code=…` — `next` przeżywa.

Wariant B (własny `token_hash` — **niezależny od przeglądarki**; zalecany,
gdy link bywa otwierany w innej przeglądarce niż rejestracja, np. Gmail na
telefonie). `next` **nie** jest potrzebny — aplikacja odbuduje zaproszenie
z `pending_team_invite_token` albo ciasteczka `pending_invite_next`:

```html
<h2>Potwierdź adres e-mail</h2>
<p>Kliknij, aby dokończyć rejestrację:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup">Potwierdź e-mail</a></p>
```

Uwagi:

- Typ **musi** odpowiadać mailowi: `signup` dla „Confirm signup”, `recovery`
  dla resetu hasła, `email_change` dla zmiany adresu. `type=email` obsługuje
  tylko zmianę adresu — z rejestracją kończy się „Brak tokenu”.
- Nie doklejaj `&next={{ .RedirectTo }}`: `RedirectTo` jest pełnym URL-em
  (często samym `/auth/confirm?next=…`), więc po zakodowaniu powstaje pętla.
  `celPoPotwierdzeniu()` ją łapie, ale lepiej nie tworzyć jej w szablonie.
- Wariant A nadal działa: `{{ .ConfirmationURL }}` wraca na `emailRedirectTo`
  z `code` (PKCE) i `next`; wtedy link trzeba otworzyć w tej samej
  przeglądarce, w której powstało konto (PKCE wymaga `code_verifier`).
- **Uwaga do wariantu A:** `{{ .ConfirmationURL }}` prowadzi najpierw na
  `/auth/v1/verify` Supabase, a **tam token zużywa GET** — skaner poczty może
  go zjeść przed użytkownikiem. Wtedy zostaje ekran `/auth/error` z
  komunikatem „link był już użyty” i przyciskiem logowania.
- Wariant B (`token_hash` prosto na `/auth/confirm`) omija ten problem:
  skaner widzi tylko ekran z przyciskiem, a token zużywa `POST` po kliknięciu.

## 4. Weryfikacja

Pełna bramka (wyniki z 2026-12-13, po utwardzeniu potwierdzania e-maila):

```
npx tsc --noEmit        # 0 błędów
npm run lint            # 0 błędów, 0 ostrzeżeń
npm test                # 65 plików / 735 testów, wszystkie zielone
npm run build           # bez błędów; nowe trasy /auth/confirm i /auth/confirm/verify
npm run check:budget    # 2856 KB, największy chunk 367 KB — budżet OK
```

Dodatkowo build potwierdza, że `.next/server/app/instalacja.html` zawiera
`__deferredInstallPrompt`, `talent:install-prompt-ready` i
`talent:app-installed` — skrypt trafia do HTML przed hydratacją.

## 5. Rollback

- Kod: `git revert <commit>` (bez zmian w bazie i migracjach).
- Produkcja: `npx vercel rollback` do poprzedniego deploymentu.

## 6. Utwardzenie potwierdzania e-maila (wdrożone 2026-12-13)

### Objawy z produkcji

- Supabase Auth: dwa `POST /verify` w tej samej sekundzie (17:22:09) —
  pierwszy `200`, drugi `403 One-time token not found`.
- Rodzic po kliknięciu linku potwierdzającego (WP Poczta) tracił `next` i
  lądował na pustym `/dashboard` („Wybierz drużynę”) zamiast na
  `/zaproszenia/<token>`.

### Co zmieniono

| Obszar | Zmiana |
| --- | --- |
| Transport | `/auth/confirm` to teraz **strona** z formularzem; token zużywa wyłącznie `POST /auth/confirm/verify` (303). GET skanera poczty nie pali OTP. |
| Podwójny strzał | Po błędzie `verifyOtp`/`exchangeCodeForSession` trasa woła `getUser()` (3 próby po 200 ms). Istniejąca sesja = sukces i redirect, brak sesji = `/auth/error` z `next` + `powod=link`. |
| Kontekst zaproszenia | `?next=` → ciasteczko `pending_invite_next` (30 min) → `pending_team_invite_token` → `/dashboard`. Ciasteczko kasowane po przyjęciu zaproszenia i ustawiane przy starcie rejestracji. |
| Service worker | `public/sw.js`: twardy bypass `/auth/*` i `/zaproszenia/*` (bez `respondWith`, cache i Navigation Preload), `CACHE_NAME = talent-static-v16`. |
| Ekran błędu | `/auth/error` zachowuje `next` w linku logowania i pokazuje komunikat „Ten link był już użyty…” z przyciskiem „Zaloguj się”. |
| UX zaproszenia | Baner „Otwórz w Chrome/Safari” przy przeglądarce wbudowanej, komunikat o niezgodnym adresie (z adresem zaproszenia i zalogowanego konta), boks na `/druzyny/nowa`. |
| Logowanie/reset | `next` przeżywa przełączniki login ↔ rejestracja ↔ reset hasła; reset prefills e-mail. |

### Testy (przyrost +38)

- `lib/auth/ciasteczko-zaproszenia.test.ts` — 11
- `lib/auth/potwierdzenie-email.test.ts` — 18
- `lib/auth/confirm-transport.test.ts` — 5 (strażnik GET vs POST)
- `lib/sw-auth-bez-cache.test.ts` — 4 (bypass + cache v16)

### Ręczne sprawdzenia po wdrożeniu

1. Zarejestruj konto z `/zaproszenia/<token>` (rodzic) i otwórz mail
   w WP Poczcie/Safari — po „Potwierdź konto” wróć na zaproszenie.
2. Otwórz link dwukrotnie (dwie karty) — druga karta nie może pokazać
   `One-time token not found`, tylko cel zaproszenia/pulpitu.
3. Android Chrome: zainstaluj PWA i sprawdź, że przycisk instalacji pojawia
   się po hydratacji (skrypt w `<body>`).
4. WhatsApp/Messenger: link zaproszenia pokazuje baner o otwarciu w Chrome
   lub Safari; logowanie Google kończy się w przeglądarce systemowej.
5. Sprawdź, że po przyjęciu zaproszenia ciasteczko `pending_invite_next`
   zniknęło (DevTools → Application → Cookies).

