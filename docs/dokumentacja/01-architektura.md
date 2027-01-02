# 01 — Architektura

## 1. Do czego służy aplikacja

Talent to wielodostępna (multi-tenant) aplikacja dla klubów i trenerów piłkarskich.
Jeden użytkownik może prowadzić wiele drużyn i przełączać się między nimi, a jedna
drużyna może mieć wielu członków kadry oraz rodziców przypisanych do konkretnych
zawodników.

Główne obszary produktu:

| Obszar | Co robi |
| --- | --- |
| Pulpit trenera | tydzień z wydarzeniami, najbliższe zajęcia, frekwencja miesiąca, zajęcia bez wpisów, pigułka frekwencji przy wydarzeniu (deklaracje rodziców + lista obecności) |
| Kadra | zawodnicy, wyszukiwanie, ostatnie 5 treningów, frekwencja, import CSV/wklejania, zapraszanie rodziców |
| Kalendarz | miesiąc + panel dnia, treningi/mecze/sparingi/turnieje, serie cykliczne, okresy wolne, święta, przenoszenie, obecności |
| Statystyki | ranking frekwencji, braki wpisów, wykres miesięczny, presety okresów |
| Sezon | mecze i sparingi, wynik z perspektywy własnej drużyny, gospodarz/gość |
| Panel rodzica | dzieci, frekwencja, najbliższe zajęcia, deklaracje obecności, kalendarz, kontakt do trenera |
| Konto | profil, motyw, push, zgody RODO, kopia zapasowa JSON, usunięcie konta (`/profil` → przekierowanie na `/ustawienia`) |
| Demo | wspólne konto z fikcyjnymi danymi, resetowane codziennie cronem |

## 2. Stack technologiczny

| Warstwa | Technologia | Gdzie widać |
| --- | --- | --- |
| Framework | Next.js 16.5, App Router, Webpack (`next dev --webpack`) | `app/`, `next.config.ts` |
| UI | React 19, Server Components domyślnie, `'use client'` punktowo | `app/**/page.tsx`, `components/` |
| Język | TypeScript 5.7, `strict: true`, alias `@/*` → katalog główny | `tsconfig.json` |
| Styl | Tailwind CSS 4 (`@tailwindcss/postcss`), własne tokeny CSS | `app/globals.css` |
| Ikony | `lucide-react` (optymalizowane przez `optimizePackageImports`) | wszystkie ekrany |
| Toasty | `sonner` | `components/AppToaster.tsx`, `components/ToastListener.tsx` |
| Motyw | `next-themes` (`attribute="class"`, `storageKey="talent-theme"`) | `components/ThemeProvider.tsx` |
| Auth + DB | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | `lib/supabase/*`, `proxy.ts` |
| Walidacja | Zod 4 | `lib/schemas.ts`, akcje serwerowe |
| Push | `web-push` (VAPID) + service worker | `lib/push.ts`, `public/sw.js` |
| Monitoring | `@sentry/nextjs` | `instrumentation*.ts`, `lib/push.ts` |
| Testy jednostkowe | Vitest 5 | `lib/**/*.test.ts` |
| Testy E2E | Playwright 1.63 | `tests/*.spec.ts` |
| Hosting | Vercel (`fra1`) + GitHub Actions | `vercel.json`, `.github/workflows/` |

Świadome decyzje:

- **Brak ORM** — zapytania idą przez typowany klient Supabase, a typy tabel
  generuje `npm run types:db`. Nie ma Prisma ani Drizzle.
- **Brak własnego backendu HTTP** — logika zapisu siedzi w Server Actions
  (`'use server'`), a route handlery istnieją tylko tam, gdzie potrzebny jest
  czysty HTTP (cron, service worker, pobieranie pliku).
- **Brak cache'owania między użytkownikami** — ekrany zależne od sesji są
  `force-dynamic`; `cache()` z Reacta służy tylko do deduplikacji zapytań
  w ramach jednego renderu.

## 3. Warstwy i katalogi

```
app/            routing, strony (RSC), Server Actions, route handlery
  (app)/          panel trenera — wspólny layout z sidebar/dolną nawigacją
  (rodzic)/       panel rodzica — osobny layout i nawigacja
  auth/           logowanie, rejestracja, reset hasła, callback OAuth/OTP
  api/            cron, backup JSON, klucz VAPID, subskrypcja push
  zaproszenia/    przyjmowanie zaproszeń do drużyny (publiczne)
  instalacja/     instrukcja dodania ikony na ekran główny (publiczna)
  demo/           wejście do wspólnego konta demo
  start/          statyczny fallback startu PWA (/start)
components/     komponenty współdzielone (nawigacja, formularze, push, PWA)
  dashboard/      klocki pulpitu (liczniki, ikony, „do sprawdzenia”)
lib/            logika domenowa, dostęp do bazy, schematy, czyste funkcje
  supabase/       klienty: server, client, admin (service role), proxy
supabase/       konfiguracja CLI + migrations/ (jedyne źródło schematu)
public/         landing, ikony PWA, sw.js, fonty, obrazki
scripts/        bramki jakości, generatory typów i PDF, narzędzia deweloperskie
tests/          Playwright E2E + fixture'y
docs/           dokumentacja, notatki wdrożeniowe, samouczek trenera (HTML + PDF)
```

Zasada kierunku zależności: **trasy → `lib/`**, nigdy panel trenera → panel
rodzica (i odwrotnie). Dlatego wspólne akcje (`wyloguj`, `aktualizujProfil`)
leżą w `lib/auth-akcje.ts` i `lib/profil-akcje.ts`, a nie w katalogu jednej trasy.

## 4. Przepływ żądania

```
Przeglądarka / PWA
   │  żądanie HTTP (cookies sesji Supabase + `device`)
   ▼
proxy.ts  (Next.js „proxy”, dawniej middleware)
   ├─ ustawia cookie `device` (desktop/android/ios) na podstawie User-Agent
   └─ lib/supabase/proxy.ts
        ├─ ścieżki publiczne → przepuszcza bez sprawdzania sesji
        ├─ getClaims() → weryfikacja JWT (lokalnie, JWKS) + odświeżenie sesji
        └─ brak sesji → redirect /auth/login
   ▼
Server Component (page.tsx)  ── RLS ──►  Supabase Postgres
   │  createClient() z cookies użytkownika
   │  cache() deduplikuje te same zapytania w jednym renderze
   ▼
HTML (streaming) + hydratacja komponentów 'use client'
   │
   └─ formularz → Server Action ('use server')
        ├─ walidacja Zod
        ├─ enforceRateLimit() (RPC check_rate_limit)
        ├─ zapytanie/update pod RLS
        ├─ revalidatePath(...)
        └─ redirect(...) lub zwrot stanu formularza
```

Kluczowe konsekwencje:

1. **Autoryzację egzekwuje baza (RLS), nie UI.** Ukrycie przycisku to UX,
   nie bezpieczeństwo; każda polityka jest opisana w [03](03-model-danych.md).
2. **`service_role` omija RLS** i jest używany tylko w czterech miejscach:
   wysyłka push, kontakt do trenera dla rodzica, demo, usuwanie konta.
3. **Jeden render = jedno sprawdzenie sesji.** `getAuthUser()` i `getDruzyny()`
   są opakowane w `cache()`, więc TopBar i strona nie pytają Supabase dwa razy.

## 5. Grupy tras

| Grupa / katalog | Layout | Dostęp | Przeznaczenie |
| --- | --- | --- | --- |
| `app/(app)/` | sidebar + dolna nawigacja trenera | zalogowany, nie „tylko rodzic” | pulpit, kadra, kalendarz, statystyki, sezon, drużyny, profil, ustawienia |
| `app/(rodzic)/` | własny nagłówek + dolna nawigacja rodzica | zalogowany | `/rodzic`, `/rodzic/dziecko/[id]`, `/rodzic/kalendarz`, `/rodzic/ustawienia` |
| `app/auth/` | `app/auth/layout.tsx` (czysty kontener) | publiczny | login, rejestracja, reset hasła, błąd weryfikacji |
| `app/api/` | — | zależy od endpointu | cron, backup, push |
| `app/zaproszenia/[token]/` | własna strona | publiczny (przyjęcie wymaga logowania) | zaproszenia do drużyny |
| `app/demo/` | własna strona | publiczny | wejście na wspólne konto demo |
| `app/start/` | własna strona | publiczny | fallback splashu PWA (manifest startuje z `/dashboard`) → `/dashboard` |
| `app/prywatnosc/`, `app/regulamin/` | własne strony | publiczny | dokumenty prawne |

Uwagi:

- `(app)` i `(rodzic)` to **grupy tras** — nie tworzą segmentu w URL.
- Layout `(app)` sprawdza `isParentOnly()` i przekierowuje rodzica do `/rodzic`,
  żeby nie pokazywać mu ekranów bez danych.
- Layout `(rodzic)` sprawdza tylko zalogowanie; trener, który jest też rodzicem,
  dostaje dodatkowy skrót „Panel trenera”.
- Landing pod `/` **nie jest** stroną Next.js — `next.config.ts` przepisuje `/`
  na statyczny `public/talent-landing-v10-intro.html` (`beforeFiles`).

## 6. Model renderowania

| Mechanizm | Gdzie | Dlaczego |
| --- | --- | --- |
| Server Components (domyślnie) | prawie wszystkie `page.tsx` | dane z Supabase bez przeciekania kluczy do przeglądarki |
| `'use client'` | komponenty interaktywne (nawigacja, formularze, przełączniki, modale) | stan, efekty, `usePathname`, `createPortal` |
| `force-dynamic` | `/dashboard`, `/kalendarz`, `/kadra` | dane zależą od sesji i „teraz”, cache między użytkownikami byłby błędem |
| `force-static` | `/start` | fallback startu PWA ma malować się natychmiast z CDN, zanim obudzi się funkcja |
| `cache()` (React) | `getAuthUser`, `getDruzyny`, `getRodzicPanel`, `getDzieckoSzczegoly`… | deduplikacja w obrębie jednego żądania |
| `revalidatePath` | po każdej mutacji | odświeżenie RSC bez pełnego reloadu |
| `redirect()` | po zapisie | wzorzec POST → redirect (zachowanie historii i odświeżania) |
| `after()` (`next/server`) | wysyłka push po deklaracji | odpowiedź dla rodzica nie czeka na urządzenia kadry |
| `experimental.staleTimes` | `next.config.ts` (`dynamic: 30`, `static: 300`) | router cache: powrót na odwiedzoną zakładkę jest natychmiastowy, bez żądania RSC (domyślne 0 s = nowy render po sieci przy każdym kliknięciu) |

Podział na warianty nie jest robiony w CSS: `proxy.ts` wykrywa platformę
z `User-Agent` (`wykryjPlatforme` z `lib/platforma.ts`) i zapisuje cookie
`device` z wartością `desktop`, `android` albo `ios`. `getDevice()` czyta je
w Server Component i wybiera komponent pulpitu (`DashboardAndroid`,
`DashboardIos` albo `DashboardClient` + `NewEventFAB`). Nawigacja trenera robi
to samo: `app/(app)/layout.tsx` przekazuje `platforma` do `BottomNav`, który
renderuje `MobilnaNawigacjaAndroid` albo `MobilnaNawigacjaIos`. Dzięki temu
wersja mobilna nie wysyła kodu desktopowego, a poprawkę Androida można zrobić
bez ruszania iOS (i odwrotnie). Desktop w wąskim oknie (poniżej `md`) dostaje
wariant Android kapsuły jako neutralny układ.

## 7. Uwierzytelnianie i role

### 7.1 Uwierzytelnianie

- Supabase Auth: e-mail + hasło; dodatkowo logowanie Google przez
  `/auth/callback` (PKCE, `exchangeCodeForSession`).
- Potwierdzenia e-mail i reset hasła przechodzą przez `/auth/confirm`.
  Link z maila otwiera **lekki ekran z przyciskiem** (`app/auth/confirm/page.tsx`),
  a jednorazowy token zużywa dopiero `POST /auth/confirm/verify`
  (`verifyOtp` dla `token_hash` + `type` albo `exchangeCodeForSession` dla
  `code`, parytet z `/auth/callback`). Przy linkach `token_hash` (wariant B
  szablonu) automatyczny GET skanera poczty (WP Poczta, Onet, Outlook, Apple
  Mail) nie pali tokenu; wariant `code` z `{{ .ConfirmationURL }}` zużywa token
  jeszcze po stronie Supabase, więc ekran błędu prowadzi wtedy do logowania.
  Biała lista typów OTP siedzi w `lib/auth/cel-po-potwierdzeniu.ts`, a
  orkiestracja (sesja po błędzie `verifyOtp`, wybór celu, zgoda RODO) w
  `lib/auth/potwierdzenie-email.ts`.
- Rejestracja wysyła `emailRedirectTo` = `${origin}/auth/confirm?next=…`
  (`zbudujEmailRedirectTo()`), więc kontekst zaproszenia jedzie w linku z maila.
  Gdy szablon maila obetnie `?next=`, `/auth/confirm` odbudowuje powrót
  trzema kanałami: `pending_invite_next` (ciasteczko 30 min zapisane przy
  starcie rejestracji z `/zaproszenia/<token>`), `pending_team_invite_token`
  w metadanych konta (`getPendingTeamInvitePath()`), a dopiero potem
  `/dashboard`.
- Podwójny `POST /verify` (skaner, podwójne kliknięcie) nie pokazuje błędu:
  po `verifyOtp`/`exchangeCodeForSession` z błędem trasa sprawdza `getUser()`
  (3 próby po 200 ms). Jeśli pierwszy strzał zdążył zapisać sesję, kończy
  sukcesem; bez sesji kieruje na `/auth/error` z zachowanym `next`.
- Ochrona przed open redirect: `safeNext()` w `lib/auth/safe-redirect.ts`
  (tylko ścieżki relatywne lub hosty z białej listy).
- Po zalogowaniu `ensureConsentRecord()` dopisuje zgodę RODO do `user_consents`
  (wersje `1.0`), jeśli użytkownik zaakceptował regulamin przy rejestracji.
- `getAuthUser()` używa `getClaims()` — weryfikacja JWT lokalnie (JWKS), bez
  sieciowego round-tripu; przy kluczach HS256 następuje fallback do `getUser()`.

### 7.2 Role

| Rola | Skąd | Co może |
| --- | --- | --- |
| właściciel drużyny | `druzyny.user_id = auth.uid()` | wszystko w drużynie; w UI pokazywany jako **kierownik** (`admin`) |
| `admin` (kierownik) | `druzyna_czlonkowie.rola = 'admin'` | edycja drużyny, skład kadry, zapraszanie trenerów; **nie** zaprasza kierowników |
| `trener` | `druzyna_czlonkowie.rola = 'trener'` | kadra, kalendarz, obecności, statystyki, sezon, zapraszanie rodziców do zawodników |
| `rodzic` | `druzyna_czlonkowie.rola = 'rodzic'` + wpis w `zawodnik_opiekunowie` | tylko własne dzieci, ich wydarzenia i deklaracje; brak dostępu do kadry drużyny |

Reguły egzekwowane w kodzie **i** w RLS:

- Właściciel zawsze wygrywa jako `admin` (`resolveDruzynaRola`).
- Rola `rodzic` nigdy nie jest zamieniana na `trener` w UI.
- `requireTeamRole(druzynaId, allowed)` sprawdza rolę po stronie serwera
  i przekierowuje: brak sesji → `/auth/login`, brak roli → `/dashboard`,
  brak drużyny → `/druzyny`.
- Rodzic, który ma wyłącznie rolę `rodzic` we wszystkich drużynach
  (`isParentOnly()`), nie wchodzi do `(app)`.

## 8. Motyw jasny / ciemny

- Jeden przełącznik: **Ustawienia → Wygląd** (`ThemeToggle`). W górnym pasku
  celowo nie ma ikony motywu.
- `next-themes` ustawia klasę `light`/`dark` na `<html>`; domyślnie działa tryb
  systemowy (`prefers-color-scheme`).
- Skrypt anty-FOUC w `app/layout.tsx` ustawia klasę **przed pierwszym
  malowaniem**, więc nie ma białego mignięcia.
- Kolory wyłącznie z tokenów w `app/globals.css`: `bg-surface-1`, `text-fg-muted`,
  `border-line`, `text-ok`, `text-danger`, `text-warn`, `text-info`, `text-fun`.
- Nowy token trzeba dodać **w obu paletach**; parytet nazw i kontrast WCAG pilnuje
  `lib/theme-tokens.test.ts`, a brak literalnych kolorów — `lib/theme-literals.test.ts`.
- Świadome wyjątki (mogą być literalne): biały przycisk Google, gradienty
  akcentowe, kolory wykresów SVG, wydruk A4, `theme_color` w manifeście PWA.
- Pola tekstowe (`input`, `select`, `textarea`) mają na telefonie (`< 768px`)
  **16 px** mimo utility `text-sm` — inaczej Safari na iOS sam powiększa widok
  przy fokusie pola. Reguła stoi w `app/globals.css` **poza `@layer`**, bo
  utility siedzą w warstwie i wygrałyby z gołym selektorem elementu.
  `maximum-scale=1` w viewporcie jest świadomie nieużywane: blokuje też zoom
  dwoma palcami, czyli odbiera użytkownikowi powiększanie treści (WCAG 1.4.4).

## 9. PWA i service worker

| Element | Plik | Zachowanie |
| --- | --- | --- |
| Manifest | `public/manifest.json` | nazwa, ikony sygnetu `t.` na **ciemnym kaflu marki** (tło `--color-surface-1`, czysto biała litera `--color-fg`, żywa zielona kropka `--color-ok`; pełny kwadrat bez zaokrągleń — maski nakłada system) w trzech rolach: `any` (192/512), `maskable` (192/512, znak w kole bezpiecznym 40% boku) i `monochrome` (512, biała sylwetka na przezroczystym tle dla ikon tematycznych Androida 13+); iOS dostaje ten sam ciemny kafel jako `app/apple-icon.png` (180×180) plus kopia `public/apple-touch-icon.png` (fallback `/apple-touch-icon.png` dla statycznego landingu `/`, który nie ma metadanych Nexta) — płaski `apple-touch-icon` z ciemnym stylem ikon iOS przyciemniał jasne tło i gubił ciemną literę `t`; `start_url: /dashboard`, `background_color: #ffffff` (jasne tło splashu Androida — **celowo inne niż ciemny kafel ikony**, żeby znak kontrastował na ekranie startowym), `theme_color: #f1f5f9` (jasny motyw aplikacji); wszystko generuje `scripts/generate-icons.mjs` (ikony RGB bez kanału alfa dla iOS/Androida, alfa tylko w `monochrome`) |
| Splash (fallback) | `app/start/page.tsx` | statyczny HTML, potem **inline skrypt** przechodzi na `/dashboard` (bez czekania na hydratację: na LTE ~330 ms szybciej); używany przy wejściu na `/start`, bo manifest startuje bezpośrednio z `/dashboard` |
| Rejestracja SW | `components/ServiceWorkerRegister.tsx` | tylko produkcja; w dev rejestracje są wyrejestrowywane |
| Service worker | `public/sw.js` | cache statyków (`talent-static-v21`), twardy bypass `/auth/*` i `/zaproszenia/*` (bez `respondWith`, cache i Navigation Preload — inaczej drugi `POST /verify` palił token, a powrót z Google `/auth/callback?code=…` zużywał jednorazowy kod PKCE drugi raz i kończył się `flow_state_not_found`), `/start` w trybie stale-while-revalidate **tylko dla nawigacji dokumentu** i **tylko dla odpowiedzi `text/html`** (payloady RSC z `?_rsc` / `RSC` / `Next-Router-Prefetch` idą prosto do sieci — inaczej ikona PWA otwierała surowy lot RSC), `Navigation Preload` dla pozostałych nawigacji (`preloadResponse`; pochodne 3xx wracają do przeglądarki jako prawdziwe przekierowanie), a przy braku sieci nawigacja dostaje statyczną `/offline` zamiast `chrome-error`; obsługa `push`, `notificationclick`, `pushsubscriptionchange` |
| Aktualizacja | toast „Dostępna nowa wersja” | `SKIP_WAITING` dopiero po kliknięciu „Odśwież” — aplikacja nie przeładowuje się w środku pracy |
| Instalacja | `components/PWAInstallPrompt.tsx` | zachęta na Androidzie i instrukcja na iOS (push wymaga instalacji od iOS 16.4) |

Nagłówki dla `/sw.js`: `Cache-Control: max-age=0, must-revalidate` oraz
`Service-Worker-Allowed: /`. Fonty landingu są niezmienne (`immutable`, 1 rok),
a `/` ma `max-age=300, s-maxage=3600`.

## 10. Obsługa błędów i obserwowalność

| Mechanizm | Plik | Kiedy |
| --- | --- | --- |
| `error.tsx` | `app/error.tsx`, `app/(app)/error.tsx`, `(app)/kadra/error.tsx`, `(rodzic)/error.tsx` | błąd renderu w danym segmencie |
| `global-error.tsx` | `app/global-error.tsx` | błąd poza layoutem |
| `not-found.tsx` | `app/not-found.tsx`, `(app)/not-found.tsx` | brak zasobu |
| Tłumaczenie błędów | `lib/errors.ts` | `getErrorMessage()` mapuje kody Supabase na polskie komunikaty |
| Sentry | `instrumentation.ts`, `instrumentation-client.ts` | startuje tylko z `NEXT_PUBLIC_SENTRY_DSN`; w przeglądarce SDK (~133 kB gzip) wczytuje się **leniwie** w pierwszej wolnej chwili (`requestIdleCallback`, limit 3,5 s), a błędy z pierwszych sekund czekają w buforze; `dataCollection` wyłącza dane osobowe |
| Web Vitals | `components/WebVitalsReporter.tsx`, `lib/sentry-mostek.ts` | do Sentry trafiają tylko metryki „poor” (wysyłka przez mostek `window.__talentSentry`; SDK nadal ładowany leniwie, poza ścieżką startu) |
| Logi funkcji | `console.error` z prefiksami `[push]`, `[powiadomienia]`, `[deklaracje]` | każda ścieżka raportująca do Sentry ma też log |

## 11. Wydajność i bezpieczeństwo

- **Budżet bundla**: chunk ≤ 550 KB, First Load JS trasy ≤ 1000 KB, cały JS klienta ≤ 2950 KB
  (`scripts/check-bundle-budget.mjs`, po `npm run build`).
- **Kopie SDK Sentry**: Next 16 (webpack) buduje `instrumentation-client` w obu warstwach klienta
  (`main-app` dla App Routera i `main` dla Pages Routera). W `.next/static/chunks` są więc dwie kopie SDK;
  strony App Routera ładują tylko tę z `main-app`. Limit całości (2950 KB) uwzględnia obie — nie da się
  ich rozdzielić z kodu aplikacji. Zapas na rozbudowę ekranu `/statystyki` (Trener/Kierownik: pasek
  okresów, wykres trendu, rankingi, tabela drużyn, modal porównania kwartałów, eksport CSV) to ~42 KB
  własnego chunku tej trasy.
- **Start na wolnym łączu** (pomiar Playwright + CDP `Network.emulateNetworkConditions`,
  ścieżka przez fallback `/start` → nagłówek pulpitu, 390×844; manifest PWA startuje
  obecnie bezpośrednio z `/dashboard`):

  | Profil | przed 2026-12-08 | po (Sentry leniwie + inline redirect w `/start`) |
  | --- | --- | --- |
  | Wi-Fi | 869 ms | **478 ms** |
  | LTE 8/2 Mb/s, 60 ms | 1425 ms | **1081 ms** |
  | słaby 1.5/0.5 Mb/s, 150 ms | 3576 ms | **1718 ms** |

  JS na starcie: 258 kB → 184 kB (Sentry ~133 kB gzip zszedł ze ścieżki startu),
  a `/start` nie pobiera już chunków potrzebnych tylko do hydratacji shellu.
  Kliknięcia w dolną nawigację: ~60–70 ms (router cache + `router.prefetch()`
  po sygnale intencji). Nawigacja trenera ma `prefetch={false}` na wszystkich
  linkach i dogrzewa trasę dopiero na `pointerenter` / `pointerdown` / `focus`
  (`components/nawigacja/uzycie-prefetch.ts`) — automatyczny prefetch paska
  bocznego i kapsuły odpalał po wejściu na `/dashboard` salwę ~16 wywołań
  funkcji serverless. Panel rodzica został przy jawnym `prefetch` (ma tylko
  jedną wersję nawigacji, więc nic nie dubluje).
- **Wybudzanie PWA** (`npm run perf:start` — ten sam profil telefonu, mierzy
  ścieżkę fallbacku `/start` → widoczny nagłówek, FCP/LCP, liczbę DOCUMENTÓW i stan workera):

  | Co mierzymy | Wynik |
  | --- | --- |
  | Dokumenty po drodze (przez `/start`) | 2 — `/start` (cache SW) → `/dashboard` |
  | Navigation Preload | włączony (`navigationPreload.enable()` w `activate`) |
  | FCP / LCP (build lokalny, trener) | 164–204 ms / 164–212 ms |
  | Czas do nagłówka (build lokalny) | 549–618 ms |

  Worker odbiera `preloadResponse`, więc dokument Pulpitu nie leci dwa razy,
  a pochodne 3xx (`/dashboard` → `/rodzic` dla opiekuna i → `/auth/login` bez
  sesji) wracają do przeglądarki jako prawdziwe przekierowanie — zmierzone
  licznikiem proxy: dokładnie **1** żądanie `/dashboard` (307) + **1**
  `/auth/login`. Bez tego pod adresem `/dashboard` wyrenderowałaby się treść
  `/rodzic` (zły URL, zły stan routera i historii).

  Produkcja, ścieżka fallbacku `/start` bez sesji (LTE 8/2 Mb/s + 60 ms):
  **1844 ms** do formularza logowania, FCP 352 ms, **3** dokumenty
  (`/start` → `307 /dashboard` → `/auth/login`) — to cena dwóch przeskoków
  splash → Pulpit → logowanie, widoczna wyłącznie u wylogowanych. Sam start
  z manifestu (`/dashboard`) idzie prosto przez bramę sesji: `/dashboard` →
  `307 /auth/login` bez sesji albo `/dashboard` → `307 /rodzic` dla konta
  z rolą wyłącznie `rodzic`.
- **Wejście rodzica** (`/rodzic`): trzy rundy do bazy zamiast czterech — pierwsza
  bierze opiekę, zawodnika i drużynę jednym JOIN-em PostgREST-a, druga (jeden
  `Promise.all`) frekwencję i najbliższe wydarzenia, trzecia deklaracje i listę
  obecności trenera. Ikona „Panel trenera” (`getDruzyny()`)
  dogrywa się w `<Suspense>` za nagłówkiem, więc nie blokuje treści panelu.
- **Landing**: statyczny HTML, fonty `woff2` z `public/fonts`, pomiar
  `npm run perf:landing` (Slow 4G + 4× CPU; budżety LCP 2500 ms, CLS 0.1).
- **Nagłówki bezpieczeństwa** (`next.config.ts`): HSTS, `X-Frame-Options`,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
  (kamera/mikrofon/geolokalizacja wyłączone).
- **CSP**: `Content-Security-Policy-Report-Only` z `lib/csp.ts` (źródła:
  własny origin + host Supabase po `https`/`wss` + ingest Sentry, gdy jest
  `NEXT_PUBLIC_SENTRY_DSN`; naruszenia lecą do Sentry przez `report-uri`).
  Tryb raportujący, bo egzekwowanie wymaga nonce — a landing to statyczny
  HTML bez renderowania po stronie serwera. Razem z nim `Cross-Origin-Opener-Policy:
  same-origin` (logowanie Google idzie przekierowaniem, więc nie wymaga popupa).
- **Obrazy**: `next/image` z `remotePatterns` tylko dla hosta Supabase
  (`/storage/v1/object/public/**`); logotypy poza `next/image` mają świadomy
  komentarz `eslint-disable`.
- **Limity**: `bodySizeLimit` Server Actions 3 MB (logo ma 2 MB, reszta to
  narzut FormData), upload logo 2 MB
  (PNG/JPG/WEBP), import CSV 200 wierszy / 100 KB tekstu, seria treningów max 52.

