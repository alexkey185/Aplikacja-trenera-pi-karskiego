# Notatka: logowanie hasłem wisiało na iPhonie w PWA (2026-12-11)

Pisana po zgłoszeniu z produkcji: rodzic wpisywał e-mail i hasło, przycisk
zmieniał się na „Logowanie...” i tak zostawało — bez błędu, bez przejścia dalej.
Pomagało dopiero zabicie i ponowne otwarcie aplikacji ze schowka.

## 1. Stan po dniu

| Sprawdzenie | Wynik |
| --- | --- |
| `npx tsc --noEmit` | 0 błędów |
| `npm run lint` | 0 błędów |
| `npm test` (Vitest) | 570/570 (48 plików, ~2,3 s) |
| `npm run build` | OK (wszystkie trasy + proxy) |
| `npm run check:budget` | OK — 103 pliki klienta, 2870 KB, największy chunk 367 KB (limit 550 KB / 3000 KB) |
| `npm run check:migrations` | OK — 14 plików, 39 nazwanych ograniczeń |
| `npm run check:rpc` | OK — 22 wywołania z kodu, każde ma twórcę w migracjach |
| `npm run test:e2e` | lokalnie **nie uruchamiane** (wymaga żywej bazy i sekretów); poszło w CI |
| CI #375 + E2E #375 (`3c5cff6`) | success |
| Deploy (Vercel) #76 (`3c5cff6`) | success — `www.talentapp.pl` na nowym buildzie |
| CI #376 + E2E #376 (`e7f743a`) | success |
| Deploy (Vercel) #77 (`e7f743a`) | success |
| Chunk logowania z produkcji | `/_next/static/chunks/app/auth/login/page-d9668361230c7718.js` (8230 B): jest `location.assign`, jest nowy komunikat Google, **nie ma** `refresh()` |
| Chunk rejestracji z produkcji | `/_next/static/chunks/app/auth/sign-up/page-1e65aa36cc6346a7.js` (13 707 B): jest komunikat „Odśwież stronę, aby wejść do panelu”, jest `location.assign`, **nie ma** `refresh()` |

## 2. Objaw i ślad w sieci

W narzędziach Safari (iPhone, PWA) widać było dokładnie jedno żądanie:

```
POST /auth/v1/token?grant_type=password   200 OK
   (cisza)
```

Po `200 OK` nie leciało **nic**: ani żądanie RSC do Vercela, ani `/rest/v1/...`.
Ciasteczka sesji były zapisane (po ręcznym odświeżeniu użytkownik był już
zalogowany), więc problem nie leżał w Supabase, tylko w przejściu do panelu.

## 3. Przyczyna

Dwie usterki w jednej funkcji `handleEmailLogin`:

1. **`router.push()` + `router.refresh()` w tej samej klatce.** Odświeżenie
   wywołane natychmiast po `push` potrafi anulować nawigację, której App Router
   jeszcze nie wysłał. W trybie standalone Safari zostaje wtedy pusty ekran
   i brak żądań — dokładnie ten obraz z punktu 2.
2. **Brak `try/catch`.** Wyjątek (np. zablokowany zapis ciasteczka sesji
   w Safari) kończył funkcję **przed** `setIsLoading(false)`, więc stan
   ładowania zostawał do końca życia karty.

Przy okazji: `createClient()` stał w ciele komponentu, więc każdy wpisany znak
tworzył nowego klienta auth-js — kilka równoległych listenerów i wyścig
o ciasteczko.

## 4. Co zmienione

Wszystko w jednej warstwie `lib/auth/logowanie-haslem.ts`, żeby dało się to
przetestować bez DOM-u i bez Reacta:

- `celPoLogowaniu(next)` — cel po logowaniu z tych samych reguł co linki
  w mailach (`safeNext`); parametr może przyjść jako nie-tekst, więc przed
  `safeNext` jest `typeof next === 'string'`,
- `zalogujHaslem({ email, haslo, next, signIn, assign })` — **nigdy nie rzuca**;
  po sukcesie robi twardą nawigację (`window.location.assign`), a błąd, wyjątek
  Supabase i wyjątek samej nawigacji wracają jako `{ ok: false, komunikat }`,
- `przekierujTwardo(cel, assign?)` — ten sam mechanizm dla rejestracji.

Formularze:

- `app/auth/login/page.tsx` — `try/finally` (stan ładowania zdejmowany zawsze),
  `useMemo(() => createClient(), [])`, `try/catch` także wokół Google OAuth,
- `app/auth/sign-up/page.tsx` — po `signUp()` z auto-potwierdzeniem ta sama
  twarda nawigacja (sesja też jest już w ciasteczkach), `try/finally` wokół
  całej rejestracji, `useMemo` dla klienta, `try/catch` wokół Google.

Dlaczego twarda nawigacja jest tu poprawna: przeglądarka wysyła świeżo zapisane
ciasteczka i sama obsługuje `307` (`/dashboard` → `/rodzic`, bo layout `(app)`
przekierowuje opiekuna). App Router nie bierze w tym udziału, więc nie ma czego
anulować.

## 5. Testy regresyjne

- `lib/auth/logowanie-haslem.test.ts` — 13 testów: sukces → `assign('/dashboard')`,
  `?next=` honorowane, obcy host odrzucony, błąd i wyjątek (także synchroniczny)
  bez nawigacji, wyjątek z samej nawigacji → komunikat „odśwież stronę”,
  domyślnym `assign` jest `window.location.assign`, `przekierujTwardo()` zwraca
  `false` zamiast rzucać.
- `tests/01-login.spec.ts` — E2E: po błędnych danych przycisk wraca do
  „Zaloguj się” i jest aktywny (`toBeEnabled`), czyli spinner nie zostaje.

## 6. Do potwierdzenia na telefonie

Jedyna rzecz, której nie da się odtworzyć w CI: zachowanie w Safari standalone.

1. Otwórz aplikację ze schowka (nie z Safari), wyloguj się.
2. Zaloguj się e-mailem i hasłem → powinno od razu wejść na `/rodzic`
   (dla opiekuna) albo `/dashboard` (dla trenera), bez „Logowanie...”.
3. Wpisz złe hasło → toast „Nieprawidłowy e-mail lub hasło.”, przycisk znów
   „Zaloguj się”.

## 7. Wdrożenie

- `3c5cff6` — `fix(auth): twarda nawigacja po logowaniu haslem (iPhone PWA)`:
  CI #375, E2E #375, Deploy #76 — wszystkie success,
- `e7f743a` — `fix(auth): twarda nawigacja takze po rejestracji + notatka
  z incydentu` (ta notatka): CI #376, E2E #376, Deploy #77 — wszystkie success,
- produkcja serwuje nowe chunki logowania i rejestracji (patrz tabela w §1),
  więc poprawka jest na urządzeniach; PWA może potrzebować jednego
  odświeżenia, żeby pobrać nowy build (service worker ma Navigation Preload).
