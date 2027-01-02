<a href="https://demo-nextjs-with-supabase.vercel.app/">
  <img alt="Next.js and Supabase Starter Kit - the fastest way to build apps with Next.js and Supabase" src="https://demo-nextjs-with-supabase.vercel.app/opengraph-image.png">
  <h1 align="center">Next.js and Supabase Starter Kit</h1>
</a>

> **Pełna dokumentacja projektu:** [`docs/dokumentacja/README.md`](docs/dokumentacja/README.md)
> — architektura, model danych, trasy i funkcje, API/akcje, konwencje, testy
> i wdrożenie. Poniższy opis dotyczy startera Supabase, z którego projekt wyrósł.

<p align="center">
 The fastest way to build apps with Next.js and Supabase
</p>

<p align="center">
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#demo"><strong>Demo</strong></a> ·
  <a href="#deploy-to-vercel"><strong>Deploy to Vercel</strong></a> ·
  <a href="#clone-and-run-locally"><strong>Clone and run locally</strong></a> ·
  <a href="#feedback-and-issues"><strong>Feedback and issues</strong></a>
  <a href="#more-supabase-examples"><strong>More Examples</strong></a>
</p>
<br/>

## Features

- Works across the entire [Next.js](https://nextjs.org) stack
  - App Router
  - Pages Router
  - Proxy
  - Client
  - Server
  - It just works!
- supabase-ssr. A package to configure Supabase Auth to use cookies
- Password-based authentication block installed via the [Supabase UI Library](https://supabase.com/ui/docs/nextjs/password-based-auth)
- Styling with [Tailwind CSS](https://tailwindcss.com)
- Components with [shadcn/ui](https://ui.shadcn.com/)
- Optional deployment with [Supabase Vercel Integration and Vercel deploy](#deploy-your-own)
  - Environment variables automatically assigned to Vercel project

## Demo

You can view a fully working demo at [demo-nextjs-with-supabase.vercel.app](https://demo-nextjs-with-supabase.vercel.app/).

## Deploy to Vercel

Vercel deployment will guide you through creating a Supabase account and project.

After installation of the Supabase integration, all relevant environment variables will be assigned to the project so the deployment is fully functioning.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&project-name=nextjs-with-supabase&repository-name=nextjs-with-supabase&demo-title=nextjs-with-supabase&demo-description=This+starter+configures+Supabase+Auth+to+use+cookies%2C+making+the+user%27s+session+available+throughout+the+entire+Next.js+app+-+Client+Components%2C+Server+Components%2C+Route+Handlers%2C+Server+Actions+and+Middleware.&demo-url=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2F&external-id=https%3A%2F%2Fgithub.com%2Fvercel%2Fnext.js%2Ftree%2Fcanary%2Fexamples%2Fwith-supabase&demo-image=https%3A%2F%2Fdemo-nextjs-with-supabase.vercel.app%2Fopengraph-image.png)

The above will also clone the Starter kit to your GitHub, you can clone that locally and develop locally.

If you wish to just develop locally and not deploy to Vercel, [follow the steps below](#clone-and-run-locally).

## Clone and run locally

1. You'll first need a Supabase project which can be made [via the Supabase dashboard](https://database.new)

2. Create a Next.js app using the Supabase Starter template npx command

   ```bash
   npx create-next-app --example with-supabase with-supabase-app
   ```

   ```bash
   yarn create next-app --example with-supabase with-supabase-app
   ```

   ```bash
   pnpm create next-app --example with-supabase with-supabase-app
   ```

3. Use `cd` to change into the app's directory

   ```bash
   cd with-supabase-app
   ```

4. Rename `.env.example` to `.env.local` and update the following:

  ```env
  NEXT_PUBLIC_SUPABASE_URL=[INSERT SUPABASE PROJECT URL]
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=[INSERT SUPABASE PROJECT API PUBLISHABLE OR ANON KEY]
  ```
  > [!NOTE]
  > This example uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which refers to Supabase's new **publishable** key format.
  > Both legacy **anon** keys and new **publishable** keys can be used with this variable name during the transition period. Supabase's dashboard may show `NEXT_PUBLIC_SUPABASE_ANON_KEY`; its value can be used in this example.
  > See the [full announcement](https://github.com/orgs/supabase/discussions/29260) for more information.

  Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can be found in [your Supabase project's API settings](https://supabase.com/dashboard/project/_?showConnect=true)

5. You can now run the Next.js local development server:

   ```bash
   npm run dev
   ```

   The starter kit should now be running on [localhost:3000](http://localhost:3000/).

6. This template comes with the default shadcn/ui style initialized. If you instead want other ui.shadcn styles, delete `components.json` and [re-install shadcn/ui](https://ui.shadcn.com/docs/installation/next)

> Check out [the docs for Local Development](https://supabase.com/docs/guides/getting-started/local-development) to also run Supabase locally.

## Feedback and issues

Please file feedback and issues over on the [Supabase GitHub org](https://github.com/supabase/supabase/issues/new/choose).

## More Supabase examples

- [Next.js Subscription Payments Starter](https://github.com/vercel/nextjs-subscription-payments)
- [Cookie-based Auth and the Next.js 13 App Router (free course)](https://youtube.com/playlist?list=PL5S4mPUpp4OtMhpnp93EFSo42iQ40XjbF)
- [Supabase Auth and the Next.js App Router](https://github.com/supabase/supabase/tree/master/examples/auth/nextjs)

<!-- redeploy trigger: 2026-10-17 09:58:00 -->

## Uprawnienia drużynowe i demo

- Właściciel drużyny ma rolę kierownika; kierownik może edytować ustawienia i skład trenerów. Trener może prowadzić kadrę, wydarzenia i obecności, ale nie może edytować ustawień ani zarządzać członkami.
- Zaproszenia są generowane jako jednorazowe linki ważne 7 dni. Skopiuj link z ustawień drużyny i wyślij go zapraszanej osobie własnym kanałem. Dołączenie wymaga zalogowania na zaproszony adres e-mail.
- Właściciel może zapraszać kierowników i trenerów; kierownicy mogą zapraszać tylko trenerów.
- Repozytorium ma **21 plików w `supabase/migrations`** (stan na 2027-01-01), a zgodność historii migracji w bazie sprawdza `npm run check:migrations:drift` (na `main` → `exit 0`). Przed wdrożeniem uruchom tę bramkę: gdy pokaże brakujące wersje, wgraj je `supabase db push` (albo workflow „Migracje DB”), a gdy schemat już jest w bazie, a brakuje tylko wpisu w historii — `supabase migration repair --status applied <wersja> --linked`.
- Demo tworzy osobne konto z fikcyjnymi danymi. Dodaj do środowiska serwerowego Vercel `SUPABASE_SERVICE_ROLE_KEY` oraz długi, losowy `CRON_SECRET`. `DEMO_ACCOUNT_EMAIL` może pozostać `demo@example.com` albo zostać ustawiony na dedykowany, nieużywany adres.
- Vercel uruchamia reset demo codziennie o 04:00 UTC. Reset generuje bieżący miesiąc w strefie Europe/Warsaw: treningi w poniedziałki, środy i piątki o 17:00, mecze w niedziele o 11:00 (pięciu rywali w rotacji), wyniki i obecności tylko dla wydarzeń z przeszłości (obecność 80%, statusy `obecny`/`nieobecny`). Pierwsze wejście na `/demo` utworzy konto i przykładową drużynę, jeśli jeszcze ich nie ma.

## Mobilny interfejs trenera

- Dolna nawigacja to **pływający, zaokrąglony pasek** nad treścią (jak w aplikacjach typu Flashscore): pięć pozycji, aktywna ma własne jaśniejsze tło i kolor marki, więc widać, gdzie jesteś, bez czytania podpisów (`components/BottomNav.tsx`). Pasek ma półprzezroczyste tło z rozmyciem (`bg-surface-1/80` + `backdrop-blur-md`), leży przy samej dolnej krawędzi (`bottom-0`, także w PWA na iPhonie), ma `aria-label="Nawigacja (dolna)"`, a aktywna pozycja `aria-current="page"`.
- Wcześniej pasek był przyklejony do dolnej krawędzi z górną linią — zlewał się z treścią i ucinał ostatni wiersz listy dnia. FAB-y i zachęta do instalacji zostały na `bottom-24`, więc nadal wiszą nad paskiem.
- **Pierwsze dotknięcie od razu daje odzew.** Podświetlenie pozycji (`aria-current`) ustawia się już na `pointerdown`, a nie po nawigacji, więc pasek reaguje w tej samej klatce co palec — wcześniej na iPhonie pierwszy tap w „Kadrę” wyglądał jak brak reakcji, bo do zmiany ekranu pasek czekał na zakończenie routingu. Elementy dotykowe mają `touch-manipulation`, żeby Safari nie czekał 300 ms na „double tap” (dotyczy też dni w kalendarzu i polach dat).
- Strona **nie „pływa” w bok**: `html, body` mają `overflow-x: clip` (a nie `hidden` — `hidden` robi z `<body>` drugi kontener przewijania, który na iOS zostaje przesunięty po geście), a `components/HorizontalScrollGuard.tsx` zeruje `scrollX` na `scroll`, `resize`, `pageshow` i `visibilitychange`. Szeroka siatka kalendarza ani rzędy pigułek nie zostawiają już trwałego przesunięcia, po którym cała aplikacja stała „w połowie ekranu”.
- Karta zawodnika nie gasi już paska: `lib/nawigacja.ts` traktuje `/zawodnicy/...` (karta, dodawanie, import) jako podstrony **Kadry**, więc aktywna pozycja zostaje podświetlona. W nagłówku karty zamiast myślnika są **inicjały** (gdy nie ma numeru na koszulce), telefon przechodzi przez `formatujNumer()` i wygląda tak samo jak pod przyciskiem WhatsAppa, a pigułka rocznika jest bez ikony pucharu.
- Sekcja **Opiekunowie** ma jeden pełny zielony przycisk — „Zaproś i wyślij na WhatsApp” — bo numer z karty jest już wpisany; e-mail stoi pod nim jako akcja drugorzędna („Albo e-mail rodzica”). Wyjaśnienie skrócone do jednego zdania: „Link ważny 7 dni — rodzic zobaczy wyłącznie dane swojego dziecka.”
- W kalendarzu **legenda jest filtrem**: każda drużyna to pigułka (min. 28 px, `aria-pressed`), a „Wszystkie” przywraca cały grafik. Filtr przechodzi przez `filtrujPoDruzynach()` / `filtrujMapePoDruzynach()` z `lib/kalendarz-miesiac.ts`, więc kropki w siatce, licznik nad siatką, liczby w wyborze miesiąca i panel dnia zawsze pokazują ten sam zbiór; przy liczniku stoi plakietka „wszystkie drużyny” (tak jak „Nadchodzące” na pulpicie), bo przełącznik w nagłówku pokazuje jedną drużynę, a siatka rysuje wszystkie. Etykiety „Drużyny” nie ma, a okres wolny ma znacznik kwadratowy z ramką — wcześniej jego żółta kropka wyglądała jak pomarańczowa drużyna.
- Pusty dzień to **jedna linia**, nie trzy: „Nic nie zaplanowano na ten dzień.” + tekstowy link „+ Dodaj”. Pełny zielony przycisk stał obok zielonego FAB-a, czyli dwa główne CTA na jednym ekranie, i spychał kartę „Okresy wolne” pod krawędź telefonu (panel dnia ma teraz 43 px zamiast ~110). Przycisk „Dodaj” w nagłówku karty (od `sm`) pokazuje się tylko w dniach z wydarzeniami.
- Zakres przerwy wybiera **jeden kalendarz** (`components/ZakresDat.tsx`): pole pokazuje `od → do` i liczbę dni, klik otwiera arkusz od dołu z podświetlanym na żywo zakresem, a po wybraniu końca arkusz zamyka się sam. Dwa osobne `DatePicker`y ściskały się na 360 px do „16.12.2…” i pozwalały ustawić koniec przed początkiem; logika wyboru siedzi w `lib/zakres-dat.ts` (`lib/zakres-dat.test.ts`, 19 testów).
- Podczas ładowania trasy telefon pokazuje **szkielet docelowego ekranu**, a nie logo: pulpit zapowiada kartę powitania, strzałki tygodnia i wiersze dni (`app/(app)/dashboard/loading.tsx`), pozostałe trasy — nagłówek i listę kart (`app/(app)/loading.tsx`). Pełnoekranowy wordmark `talent.` przy zwykłej zmianie zakładki (np. Kadra → Pulpit) czytał się jak ponowne uruchomienie aplikacji; znak marki został tam, gdzie naprawdę znaczy „start” — na `/start`. Szkielet jest zwykłym blokiem w układzie `(app)`, nie pełnoekranową warstwą (`fixed inset-0` + `min-h-screen` tworzyły na iOS osobną warstwę kompozycji: pasek nawigacji znikał, a `kadra/loading.tsx` sam się stawał „białym ekranem”); karty szkieletu mają `bg-surface-3` z ramką, bo półprzezroczysty `surface-2` był na `surface-0` prawie niewidoczny.
- Wordmark (`components/WordmarkTalent.tsx`) to **wypalone krzywe SVG w HTML**: gruby Inter 900 z ciasnym trackingiem, litery w kolorze `var(--color-fg)`, kropka w `var(--color-ok)`. Nie jest `<text>` z fontu (napis podmieniałby się po wczytaniu `.woff2` — najpierw krój zapasowy, potem skok szerokości) ani plikiem z `public/` (osobne żądanie = „wskakiwanie” napisu na zimnym cache). Krzywe generuje `scripts/generate-wordmark.mjs`, który nadpisuje komponent **i** `public/wordmark-bold.svg`, więc nie mogą się rozjechać.
- Trasy z przewidywalnym układem mają własny szkielet — m.in. `/ustawienia` (`app/(app)/ustawienia/loading.tsx`): logo na cały ekran czytało się tam jak ponowne uruchomienie aplikacji, a nie jak wejście w formularz.
- **Logowanie hasłem zawsze się kończy** — także na iPhonie w PWA: po `signInWithPassword()` formularz robi twardą nawigację (`window.location.assign(next)`) zamiast `router.push()` + `router.refresh()`. To drugie, wołane w tej samej klatce, anulowało nawigację, której App Router jeszcze nie wysłał: po `200 OK` z `/auth/v1/token` nie leciało żadne żądanie (ani RSC do Vercela, ani `/rest/v1`), a przycisk wisiał na „Logowanie...”. Twarde przeładowanie wysyła świeże ciasteczka sesji i oddaje `307` (`/dashboard` → `/rodzic`) przeglądarce. Logika w `lib/auth/logowanie-haslem.ts` nigdy nie rzuca, a formularz zdejmuje stan ładowania w `finally`, więc błąd i wyjątek kończą się toastem, a nie spinnerem (`lib/auth/logowanie-haslem.test.ts`, 13 testów). Tę samą funkcję (`przekierujTwardo()`) woła rejestracja: `signUp()` z auto-potwierdzeniem też zapisuje ciasteczka sesji, więc `router.push()` + `router.refresh()` w `app/auth/sign-up/page.tsx` miało identyczne ryzyko zawieszenia formularza na „Tworzenie konta...”.
- **Potwierdzenie e-maila nie pali tokenu przed kliknięciem** — link z maila otwiera lekki ekran `/auth/confirm` z przyciskiem, a jednorazowy token zużywa dopiero `POST /auth/confirm/verify`. Skaner poczty (WP Poczta, Onet, Outlook, Apple Mail) robi wyłącznie GET, więc przy szablonie `token_hash` nie wywoła `403 One-time token not found`. Jeśli mimo to drugi `POST /verify` dotrze z istniejącą sesją, trasa kończy się sukcesem (`getUser()` + retry 200 ms) zamiast ekranu błędu. Kontekst zaproszenia przeżywa obcięty query dzięki ciasteczku `pending_invite_next` (30 min) i `pending_team_invite_token` w metadanych; service worker ma twardy bypass `/auth/*` i `/zaproszenia/*` (`lib/auth/potwierdzenie-email.test.ts` — 18 testów, `lib/auth/ciasteczko-zaproszenia.test.ts` — 11, `lib/auth/confirm-transport.test.ts` — 5, `lib/sw-auth-bez-cache.test.ts` — 4).

- **Eksport raportów pod telefon.** Na `< md` przycisk `CSV` znika (w `/statystyki` i w zakładce Raporty `/klub`) — plik CSV i tak otwiera się w arkuszu kalkulacyjnym. W `/statystyki` pasek pod kaflami KPI ma dwie równe kolumny (`PDF (A4)` i `Porównaj`, `min-h-[44px]`, bez pustego trzeciego slotu), a desktop (`>= md`) trzyma komplet `Porównaj kwartały` / `CSV` / `Podgląd PDF (A4)` bez zmian. Podgląd `/statystyki/druk` i `/klub/raport-druk` mają na ekranie (klasa `druk-ukryj`, więc w wydruku znikają) pasek z trzema akcjami: `Wróć`, `Zapisz / Drukuj PDF` (`window.print()`) i `Udostępnij podsumowanie` (`navigator.share`; anulowanie systemowego okna kończy się cicho, brak `share` lub inny błąd kopiuje tekst do schowka i pokazuje toast „Skopiowano podsumowanie”). Tekst podsumowania liczy czysta funkcja `lib/raport-udostepnij.ts` (nagłówek z nazwą drużyny/klubu, okres i typ zajęć, cztery wskaźniki z odmianą liczebników, TOP 3 tylko gdy jest kogo wyróżnić, stopka `Wygenerowano w talentapp.pl`, `—` zamiast `NaN%` przy zerze zajęć). Strona wydruku nie rozpycha się w poziomie (`overflow-x-clip`), a sama tabela A4 przewija się w swoim kontenerze (`overflow-x-auto print:overflow-visible`), więc w druku arkusz łamie się jak dotąd. Nie ma żadnej biblioteki do binarnych PDF-ów — PDF nadal robi przeglądarka, a CSV na serwerze nie jest blokowany. Pilnuje tego `lib/raport-eksport-mobile.test.ts` (18 testów) i `lib/raport-udostepnij.test.ts` (16).
- Pilnuje tego `lib/marka-aplikacji.test.ts` (strażnik czyta źródła; sprawdza też standardowe ikony tarczy `T.` w manifeście), `lib/start-splash.test.ts` (krzywe zgodne z plikiem brandingu, brak zależności od fontu, `start_url: /dashboard`, ciemne tło splashu i role ikon) oraz E2E `tests/11-responsywnosc.spec.ts` (nawigację łapie po `aria-label`, nie po klasach CSS).
- **Pulpit pyta bazę o połowę mniej i nie budzi niczego w tle.** Pomiar produkcji (`GET /dashboard`, Vercel `Function Invocations`): 14 zapytań do Supabase w jednym żądaniu (w tym 4 × `rpc/get_treningi_z_frekwencja` i 2 × `zawodnicy`) oraz salwa 16 wywołań funkcji w 0,7 s po wejściu na Pulpit. Teraz RPC `get_treningi_z_frekwencja` idzie **raz** — okna widoku, „Nadchodzących”, „do sprawdzenia” i miesiąca są wycinkami jednego zakresu dat (`scalonyZakres`), a wynik dzieli lokalnie `podzielTreningi` (`lib/pulpit-zapytania.ts`); `zawodnicy` czytane jest jednym zapytaniem na żądanie (mapa `druzyna_id → id zawodników` idzie też do liczników ogłoszeń, więc `rodziceDruzyny()` nie pyta drugi raz), a ogłoszenia i liczniki jadą w rundach równoległych z RPC i frekwencją. Linki Pulpitu (karty `/kalendarz/[id]/obecnosc`, `/kalendarz/nowy`, skróty, strzałki `?w=`) oraz nawigacja trenera mają `prefetch={false}` — trasę dogrzewa dopiero `router.prefetch()` na `pointerenter` / `pointerdown` / `focus` (`components/nawigacja/uzycie-prefetch.ts`). Panel rodzica został przy jawnym `prefetch` (ma jedną wersję nawigacji). Pilnuje tego `lib/pulpit-prefetch.test.ts` i `lib/pulpit-zapytania.test.ts`. Kafelek frekwencji miesiąca nie liczy już zajęć odwołanych (`odwolany` przychodzi w wyniku RPC, więc filtr nie dokłada zapytania), a ścieżka ciepła z crona dla `/rodzic` ma ten sam kontrakt `x-warmup-key` co `/dashboard` — pilnuje go `lib/supabase/proxy.test.ts` i strażnik źródła w `lib/warmup.test.ts`.

## Panel rodzica (`/rodzic`)

Rodzic widzi wyłącznie własne dzieci (RLS `players_select_parent`) i wydarzenia drużyn, w których ma członkostwo `rodzic` — dlatego ma osobną grupę tras i osobną nawigację.

| Trasa | Co pokazuje |
| --- | --- |
| `/rodzic` | dzieci z frekwencją, deklaracje obecności przy najbliższych zajęciach (etykieta „dziś / jutro / za N dni”), przełącznik push |
| `/rodzic/dziecko/[id]` | kartę zawodnika, deklaracje obecności na najbliższe zajęcia, historię deklaracji i obecności, kontakt do trenera (`mailto:`) |
| `/rodzic/kalendarz` | miesiąc z zajęciami drużyn dzieci, statusami obecności, deklaracjami oraz okresami wolnymi i świętami |
| `/rodzic/kalendarz/eksport` | plan tygodnia do wydruku / PDF (ten sam arkusz A4 co u trenera, bez kolumny „Notatki trenera”), z kodem QR do panelu rodzica; wejście z `/rodzic` przyciskiem „Plan tygodnia (PDF / Druk)” |
| `/rodzic/ustawienia` | motyw, push, profil, zmianę hasła, wylogowanie, usunięcie konta |

- Na telefonie nawigacja jest **na dole** (`components/RodzicBottomNav.tsx`: Panel / Kalendarz / Ustawienia) w tym samym pływającym, zaokrąglonym, półprzezroczystym pasku z cieniem i rozmyciem tła (`bg-surface-1/80` + `backdrop-blur-md`) co u trenera — aktywna pozycja ma własną pigułkę w kolorze marki, a każda min. 54 px wysokości. Pigułki w nagłówku pojawiają się dopiero od `md`, więc nagłówek przy 360 px mieści się w jednej linii.
- W nagłówku nie ma ikony wylogowania — wylogowanie jest w `/rodzic/ustawienia` (pełny przycisk z potwierdzeniem). Ikona w prawym górnym rogu stała obok logo na wyciągnięcie palca i kończyła sesję przy przypadkowym dotknięciu.
- Awatar dziecka pokazuje numer z koszulki, a gdy go nie ma — inicjały (`lib/inicjaly.ts`, ten sam zapas co karta zawodnika u trenera i listy obecności). Frekwencja bez danych to neutralny szary myślnik, nie czerwony alarm, a daty piszą miesiąc z małej litery („12 grudnia”) — klasa `capitalize` robiła z nich „12 Grudnia”.
- Imię z profilu wita rodzica na pulpicie, a wspólna akcja zapisu leży w `lib/profil-akcje.ts` — z niej korzysta też panel trenera.
- Kontakt do trenera (`lib/trener-kontakt.ts`) czyta `druzyna_czlonkowie` kluczem `service_role`, bo polityka RLS wpuszcza rodzica tylko do własnego wiersza. Brak klucza, brak adresu albo błąd zapytania = sekcja po prostu się nie renderuje.
- Etykiety „dziś / jutro / za N dni” liczy `lib/rodzic-czas.ts` w strefie `Europe/Warsaw` (serwer Vercela chodzi w UTC) i pokrywa je `lib/rodzic-czas.test.ts`.
- Kalendarz rodzica rysuje **tę samą siatkę co trener** (`components/SiatkaMiesiaca.tsx`): numer dnia, kropki wydarzeń w kolorach drużyn, bursztynowe okresy wolne (ferie, przerwa świąteczna) i czerwone numery świąt, a nad siatką ten sam pasek podsumowania miesiąca. Wcześniej rodzic miał własne kratki z ramkami i godzinami — bez zaznaczonych przerw, więc „pusty” miesiąc wyglądał jak brak planu, choć trener przerwę już wpisał. Pod siatką stoi karta „Przerwy i dni wolne” z nazwą i zakresem każdej przerwy, a dni z zajęciami dostają plakietkę przerwy lub święta. Siatka jest tylko do odczytu (bez `onWybierz`), a `getRodzicKalendarz()` pobiera `okresy_wolne` drużyn dzieci obok wydarzeń (RLS `parent_has_team`).
- Test E2E: `tests/14-rodzic-ustawienia.spec.ts` — dolna nawigacja, cele dotyku, brak poziomego przewijania, karty ustawień, motyw i wylogowanie; `tests/17-rodzic-kalendarz.spec.ts` — przerwa i święto widoczne w kalendarzu rodzica.

## Testowanie lokalne

Lokalny Supabase jest odizolowany od danych w `.env.local`. Wymaga Docker Desktop.

```powershell
npm run dev:local
```

Polecenie uruchamia Supabase Auth, bazę, API i Storage, aplikuje lokalny zestaw schematu oraz uruchamia Next.js z lokalnymi kluczami. Pierwszy start pobiera obrazy kontenerów i może potrwać kilka minut. Aplikacja będzie dostępna pod `http://localhost:3000`, Studio pod `http://127.0.0.1:54323`, a lokalna skrzynka testowa pod `http://127.0.0.1:54324`.

Rejestracja e-mail nie wymaga potwierdzenia w lokalnym Supabase. Google OAuth nie jest skonfigurowany lokalnie. Otwórz `/demo`, aby utworzyć fikcyjne konto i dane demonstracyjne. Aby wyczyścić lokalną bazę i zastosować migracje od początku, użyj `npm run db:local:reset`.

## Wydajność landingu

Landing (`public/talent-landing-v10-intro.html`) mierzymy na emulacji Slow 4G z 4x spowolnieniem CPU, bo tak wygląda pierwsze wejście z telefonu w słabym zasięgu.

```bash
npm run build
npm start            # w osobnym terminalu
npm run perf:landing # domyślnie http://localhost:3000/
```

Skrypt (`scripts/measure-landing-perf.mjs`) wypisuje FCP, LCP wraz ze wszystkimi kandydatami, CLS, tonaż transferu i moment dotarcia fontów. Przekroczenie budżetów (`LCP_BUDGET_MS` domyślnie 2500 ms, `CLS_BUDGET` domyślnie 0.1) kończy się kodem wyjścia 1, więc nadaje się na bramkę regresji. `CPU_RATE=1` wyłącza throttling CPU, a `RUNS` ustawia liczbę przebiegów.

Aktualny wynik referencyjny: FCP/LCP ≈ 0,6–0,8 s, CLS ≈ 0,02, 143 KB w 2 żądaniach (HTML + dwa pliki fontów).

## Motyw jasny / ciemny

Motyw wybiera się w **Ustawienia → Wygląd** (Systemowy / Jasny / Ciemny). Wybór trafia do `localStorage` pod kluczem `talent-theme` i obowiązuje w całej aplikacji, także po odświeżeniu.

Domyślnie działa **jasny motyw** — bez zapisanego wyboru aplikacja startuje z klasą `light` (`defaultTheme="light"`) nawet przy ciemnym `prefers-color-scheme`. Tryb systemowy i ciemny nadal są dostępne w kafelkach i są zapamiętywane. To jedyne miejsce zmiany motywu: w górnym pasku (`components/TopBar.tsx`) nie ma ikony motywu, bo drugi przełącznik tego samego ustawienia mylił (pokazywał tryb „następny”, nie bieżący), a na telefonie zwężał pasek obok przełącznika drużyn. Pilnuje tego `lib/topbar-motyw.test.ts`.

Jak to jest zbudowane:

- `app/globals.css` trzyma **palety w tokenach CSS**: w bloku `@theme` wartości ciemne, w `html.light` nadpisania dla jasnego. Komponenty używają wyłącznie nazw semantycznych (`bg-surface-1`, `text-fg-muted`, `border-line`, `text-ok`, `text-danger`, `text-warn`, `text-info`, `text-fun`).
- `components/ThemeProvider.tsx` opakowuje aplikację w `next-themes` (`attribute="class"`, `defaultTheme="light"`, `enableSystem`, `storageKey="talent-theme"`).
- `app/layout.tsx` renderuje `<html className="light">` i zawiera skrypt anty-FOUC: ustawia klasę `light`/`dark` na `<html>` **przed pierwszym malowaniem** (brak wpisu lub `light` → jasny, `dark` → ciemny, `system` → wg `prefers-color-scheme`), więc nie ma mignięcia palety. Ten sam layout wystawia jasny `themeColor` (`#f1f5f9`) i `appleWebApp.statusBarStyle: 'default'` dla pasków systemowych PWA.
- `components/AppToaster.tsx` przekazuje rozstrzygnięty motyw do sonnera, żeby toasty nie odstawały od reszty ekranu.

Zasady przy dodawaniu nowych ekranów:

1. Nie wpisuj kolorów literalnie (`text-white`, `bg-[#0f172a]`, `bg-white/5`). Użyj tokenu.
2. Nowy token dodaj **w obu paletach** — inaczej w jednym motywie kolor „zniknie”.
3. Zmiany w tokenach i kontrastach sprawdza `lib/theme-tokens.test.ts` (`npm test`): pilnuje parytetu nazw oraz kontrastu WCAG (AAA dla tekstu głównego, AA dla przygaszonego i kolorów semantycznych).
4. Przełącznik i zapamiętywanie wyboru pokrywa `tests/12-motyw.spec.ts`.

Świadome wyjątki (zostają literalne): biały przycisk Google, gradientowe przyciski akcentowe, kolory wykresów SVG w statystykach oraz `theme_color`/`background_color` w `public/manifest.json` (ekran startowy PWA). Manifest startuje bezpośrednio z `/dashboard` (`start_url`), a `/start` zostaje fallbackiem. `background_color` to `#101728` — dokładne tło tarczy `T.` z ikon PWA — żeby systemowy splash Androida był zawsze ciemny niezależnie od motywu aplikacji; `theme_color` zostaje `#f1f5f9` (jasny pasek w domyślnym motywie). Standardowe ikony tarczy `T.` występują w rolach `any` (`icon-192.png`, `icon-512.png`) i `maskable` (`icon-maskable-192.png`, `icon-maskable-512.png`); nie ma osobnego splashu z napisem `talent.`.

## Deklaracje obecności i powiadomienia

Rodzic jednym kliknięciem deklaruje „obecny” albo „nieobecny” (z powodem) przy
najbliższych zajęciach — w panelu `/rodzic` i na karcie dziecka. Start jest
neutralny: dopóki rodzic nie odpowie, żaden przycisk nie jest zaznaczony.
Trener **nie zatwierdza** deklaracji: frekwencję wydarzenia widzi jako trzy
małe kółka w wierszu wydarzenia — **same liczby** w trzech kolorach: zielone
ilu jest obecnych, czerwone ilu nieobecnych, szare ilu jeszcze nie odpowiedziało.
Stoją one przy każdym wierszu
„Nadchodzące” (desktop i telefon) oraz przy wydarzeniach tygodnia w widoku
mobilnym, więc frekwencję widać bez wchodzenia w trening. Wszystkie trzy listy
rysuje ten sam komponent (`PigulkaFrekwencji` w `components/dashboard/`),
a kafelek wydarzenia w modalu dnia liczników nie dubluje — wcześniejszy zapis
„Ob.: 1 Nieob.: 2” rozpychał jego dolny wiersz. Kółka są osobne, a nie sklejone
w jedną pigułkę z kreskami („9 │ 2 │ 5” czytało się jak jedna liczba), i mają
stałą średnicę (`h-5 w-5` w rozmiarze `md`, `h-[18px] w-[18px]` w `sm` dla
wąskich kolumn), więc wiersze nie „skaczą”, gdy liczba ma dwie cyfry. Ikony
✓ ✗ 🕐 zniknęły 2026-12-09: trzy znaki plus trzy cyfry nie mieściły się
w wierszu mobilnym, a kolor mówi to samo — kto nie odróżnia kolorów, dostaje
odpowiedź w `aria-label` pigułki i w `title` każdego kółka. Kółka pokazują się
zawsze wszystkie trzy (`0` też), a plakietki nie ma wcale, gdy wydarzenie nie ma
żadnych danych, żeby „0 / 0” nie wyglądało jak informacja, że nikt nie przyszedł
(`maFrekwencje` w `lib/deklaracje.ts`).

Pigułka jest **jedna dla obu źródeł**: odpowiedzi rodziców
(`deklaracje_obecnosci`) i odhaczeń trenera (`obecnosc`). Scala je
`scalFrekwencje` (`lib/deklaracje.ts`) w jeden stan na zawodnika — najpierw
nakłada deklaracje, potem **nadpisuje** je wpisami trenera, więc wpis trenera
wygrywa. Dlatego dziecko zgłoszone przez rodzica jako nieobecne, a potem
odhaczone na treningu, liczy się raz i na zielono. Wcześniej obok stały dwie
osobne plakietki (rodzica i trenera) i przy jednym wydarzeniu widniały dwie
różne liczby nieobecnych — wyglądało to jak błąd zliczania. Statusy `obecnosc`
normalizuje `naStatusObecnosci` („spozniony” → obecny, „usprawiedliwiony” →
nieobecny), tak jak reszta aplikacji. Szary segment to kadra drużyny minus
zawodnicy, o których cokolwiek wiadomo, więc wymaga listy id:
`app/(app)/dashboard/page.tsx` pobiera ją jednym wąskim zapytaniem
(`zawodnicy.select('id, druzyna_id')`) i podaje do `scalFrekwencje` razem
z `liczycDeklaracje: !isEventStartPassed(...)` — po rozpoczęciu zajęć
deklaracja nie jest już dowodem obecności, zostaje sam wpis trenera, a szary
stan znika. Kadra liczona jest też dla wydarzeń drugiej drużyny trenera.

Pigułka reaguje na oba źródła, ale źródła zostają rozdzielone: odpowiedź
rodzica trafia do `deklaracje_obecnosci`, a odhaczenie trenera do `obecnosc`
i `zapiszJednaObecnosc` nigdy nie dotyka deklaracji. Żeby nie trzeba było
odświeżać strony ręcznie, oba zapisy unieważniają trasy obu paneli:
`odswiezWidoki` w akcjach rodzica rewaliduje `/dashboard`, a ten sam helper
w akcjach obecności — `/dashboard`, `/statystyki`, `/kalendarz` i `/rodzic*`.
Unieważnienie trasy działa jednak tylko u tego, kto kliknął, więc obie strony
mają dodatkowo `AutoOdswiez` (`components/AutoOdswiez.tsx`): automat co 20 s
(stoi w ukrytej karcie, nadrabia po powrocie do karty, po `focus` i po
odzyskaniu sieci — czyli wtedy, gdy dane są naprawdę stare) plus przycisk
„Odśwież”. `router.refresh()` wymienia dane serwerowe bez przeładowania, więc
lista obecności nie traci zaznaczeń, a rodzic z odłożonym telefonem widzi
decyzję trenera bez dotykania ekranu.

Lista obecności jest celowo prosta: nazwisko, status i dwa przyciski. Rodzic
zgłasza tylko „obecny” albo „nieobecny”, a trener zawsze może to skorygować
tapnięciem — nie ma osobnych „deklaracji do rozpatrzenia”, plakietek
„od rodzica”/„od trenera” ani przycisku kasowania zgłoszenia. Korekta trenera
zapisuje się jako jego nowszy wpis w `obecnosc`, więc wygrywa z odpowiedzią
rodzica (ostatni zapis wygrywa); cofnięcie własnego wpisu odsłania z powrotem
zgłoszenie rodzica.

Ten sam język ma nagłówek ekranu `/kalendarz/[id]/obecnosc`: pigułka
„✓ 2 │ ✗ 5” (na tym ekranie ikony zostają — to nagłówek, nie wiersz listy),
osobny **szary** chip z zegarem i liczbą zawodników bez wpisu,
procent frekwencji z podpisem i pasek dzielony na zielony (obecni) i czerwony
(nieobecni) — proporcje liczone wśród wpisanych. Wcześniej stało tam „2 / 7”,
gdzie mianownik wyglądał jak cała kadra, choć oznaczał liczbę wpisanych, obok
zaś 10-px linijka „obecnych · 5 nieob. · 8 do sprawdzenia”, a zielona strzałka
„w górę” sugerowała wzrost przy 29% frekwencji. Komponent to `PasekFrekwencji`
(w tym samym katalogu co `ObecnoscForm`), żeby formularz i podgląd nie mogły
rozjechać się w dwóch miejscach.

Dane trzyma `public.deklaracje_obecnosci` (jeden wiersz na parę trening+zawodnik;
zmiana zdania to UPDATE, rezygnacja to DELETE). Wariant „zgłoszenie → decyzja
trenera” (`zgloszenia_nieobecnosci`) zostaje w bazie jako historia — aplikacja
go już nie czyta.

| Poziom | Co robi | Wymaga |
| --- | --- | --- |
| 1. W aplikacji | licznik deklaracji przy wydarzeniu na pulpicie trenera, lista deklaracji na `/kalendarz/[id]/obecnosc`, stan przycisków w `/rodzic` | migracja `20261207120000_deklaracje_obecnosci.sql` |
| 2. Web Push | Alert systemowy na telefonie/desktopie: trener dostaje push, gdy rodzic zadeklaruje nieobecność | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |

Włączenie push:

```bash
npx web-push generate-vapid-keys   # wklej klucze do .env.local / Vercel → Environment Variables
```

Para kluczy jest stała dla projektu: te same wartości muszą trafić do `.env.local` **i** do Vercela (Production + Preview). Subskrypcja zapisana przeglądarką przy jednym kluczu publicznym nie da się odszyfrować kluczem prywatnym z innego projektu. Brak kluczy niczego nie psuje: `PushToggle` pokazuje wtedy „powiadomienia nie są jeszcze skonfigurowane”, a `lib/push.ts` tylko loguje pominięcie.

Zgoda jest **na urządzenie**, nie na konto: trener włącza push na telefonie, a laptop może zostać bez powiadomień. Przełącznik jest w **Ustawieniach** (`/ustawienia`) z przyciskiem „Wyślij test”. Ten sam przełącznik stoi w `/rodzic/ustawienia` — rodzic włącza powiadomienia od 2026-12-25: dostaje push o odwołanych oraz przywróconych zajęciach, o istotnej zmianie planu (data, godzina albo miejsce) i przypomnienie dzień przed zajęciami, a push o deklaracjach obecności nadal dostaje kadra. Konto demo (`/demo`) ma push **zablokowany**: jest wspólne dla wszystkich odwiedzających, więc zapisana tam subskrypcja zbierałaby powiadomienia o cudzych zgłoszeniach na prywatnym telefonie.

Jak to działa:

- `lib/push.ts` wysyła przez `web-push`; subskrypcje czyta `service_role` (`push_subscriptions` ma RLS „tylko własne wiersze”, więc zwykły klient widzi wyłącznie swoje). Subskrypcje z odpowiedzią `404`/`410` są usuwane.
- Push jest trzymany **12 godzin** (`TTL: 43200`): zgłoszenie wpada wieczorem, a trener odbiera je rano — godzinny TTL gubił takie wiadomości.
- Mała ikona `badge` to osobny monochromatyczny plik `public/icons/badge-72.png` (generowany skryptem `scripts/generate-badge-72.mjs`); Android przycina `badge` do sylwetki, więc kolorowa ikona 192 px była tam tylko plamą.
- E-mail jest, ale **tylko dla zaproszeń**: `lib/email.ts` (Resend) wysyła link zaproszenia, gdy trener podał adres rodzica. Treść składa `lib/zaproszenia-mail.ts` — ta sama co w WhatsAppie (link + kroki instalacji), plus zdanie, że zaproszenie jest przypisane do tego adresu. Bez `RESEND_API_KEY` nic nie ginie: zaproszenie powstaje, a karta pokazuje notkę, że mail nie wyszedł i link trzeba wysłać samemu.
- Mail ma sens tylko z prawdziwym adresem rodzica — `accept_team_invite` porównuje go z kontem, więc literówka daje link, którego nikt nie przyjmie. Wysyłka idzie w `after()` (`next/server`), po odpowiedzi dla trenera; błąd Resenda trafia do Sentry, a zaproszenie zostaje w bazie. Powiadomienia o deklaracjach pozostają **push-only** — przy kilkunastu zgłoszeniach w tygodniu skrzynka trenera byłaby szumem.
- `lib/powiadomienia-tresci.ts` trzyma wszystkie napisy (czyste funkcje, pokryte testami), więc treść pusha nie rozjeżdża się z kodem.
- Wysyłka jest „best effort”: deklaracja jest już w bazie, więc awaria pusha nie pokazuje użytkownikowi błędu. Błędy wysyłki i odczytu subskrypcji lecą jednak do Sentry (`Sentry.captureException` w `lib/push.ts` i `lib/powiadomienia-wysylka.ts`) — inaczej ginęły w logach funkcji. Sentry startuje **tylko** z `NEXT_PUBLIC_SENTRY_DSN`: dopóki DSN nie ma w Vercelu, błędy widać wyłącznie w logach funkcji (`console.error`), a nic nie opuszcza infrastruktury. Jak włączyć i jak filtrować: [sekcja 8](docs/wdrozenie-push.md).
- Ścieżka nie powiadamia zgłaszającego (rodzic-trener nie dostaje pusha o własnym zgłoszeniu). Okno deduplikacji (`czyPowiadomicKadre`, 2 min) dotyczy wyłącznie potwierdzeń **obecności**: seria „obecny → nieobecny → obecny” nie zamula telefonów kadry. Nieobecność dociera zawsze — to decyzja operacyjna, a jej tag (`nieobecnosc-{zawodnik}-{data}`) i tak zastępuje poprzedni alert.
- Wysokość spamu pilnuje też tag: przy nieobecności zawiera zawodnika i dzień (`tagNieobecnosci`), bo komunikat z tym samym tagiem **zastępuje** poprzedni — przy jednym wspólnym tagu drugie zgłoszenie zjadałoby pierwsze.
- Zgłoszenie **obecności** też leci pushem, ale ma tag **na wydarzenie** (`tagObecnosci`): obecność potwierdza prawie cała drużyna, więc kolejne odpowiedzi zastępują jeden alert, a treść niesie aktualny licznik („8 obecnych, 1 nieobecny”) z `policzDeklaracje()`. Gdy licznika nie uda się policzyć, push leci bez liczb — nigdy z wymyślonymi.
- `public/sw.js` obsługuje `pushsubscriptionchange`: gdy przeglądarka sama unieważni subskrypcję, service worker odtwarza ją i zapisuje przez `POST /api/push/subskrypcja` (klucz VAPID z `/api/push/klucz`), więc telefon nie wypada z obiegu do najbliższego wejścia w Ustawienia.
- Na iPhone push działa **tylko** po dodaniu aplikacji do ekranu początkowego (iOS 16.4+); komponent `PushToggle` pokazuje wtedy instrukcję zamiast martwego przycisku.
- Droga instalacji ma jeden adres: `/instalacja` (publiczna, bez logowania). Strona rozpoznaje platformę (`lib/instalacja.ts`), na Androidzie uruchamia systemowe `beforeinstallprompt`, na iPhone pokazuje kroki Safari, a gdy link otworzył się w przeglądarce WhatsAppa/Instagrama — mówi wprost, żeby przejść do Safari/Chrome, bo tam ikony nie da się dodać. Karta `PWAInstallPrompt` pojawia się już przy pierwszym wejściu — zarówno u trenera, jak i u rodzica — a przy tworzeniu zaproszenia przycisk „Kopiuj wiadomość z instrukcją instalacji” wrzuca do schowka gotowy tekst do wklejenia w grupę.
- `/kadra` pokazuje kafel „Konta rodziców” („Brak podpiętych rodziców” / „5 z 12 zawodników ma konto rodzica”) z podpowiedzią, żeby zaprosić rodzica z karty zawodnika — bez konta rodzic nie zgłosi obecności. Liczby czyta z danych kadry (`zawodnicy` + `zawodnik_opiekunowie`), bez `service_role`, a przy komplecie kafel w ogóle się nie renderuje. Subskrypcji push kafel nie liczy — liczy wyłącznie zawodników z podpiętym kontem rodzica (`lib/konta-rodzicow.ts`), bo to ono blokuje deklaracje.
- Zamiast wklejania w grupę jest też wysyłka **per rodzic**: z karty zawodnika przycisk „Wyślij zaproszenie na WhatsApp” otwiera `wa.me` z gotową treścią (link zaproszenia + kroki instalacji), więc trener tylko naciska „Wyślij”. Numer pochodzi z `zawodnicy.kontakt_rodzica`, a gdy tam pusto — z telefonu w zgodzie RODO (`lib/whatsapp.ts` normalizuje zapis: 9 cyfr dostaje kierunkowy `48`, `00…` i zero wiodące są zdejmowane, śmieci odrzucane). Automatycznej wysyłki nie ma świadomie: wymagałaby WhatsApp Business API (konto Meta, zweryfikowany numer, zatwierdzony szablon, zgoda odbiorcy, opłaty), a przy kilkunastu rodzinach jedno tapnięcie jest szybsze. Jedno zastrzeżenie: na telefonie `wa.me` otwiera aplikację z gotowym tekstem, ale na komputerze prowadzi do WhatsApp Web — bez połączonego telefonu trener zobaczy tam ekran z kodem QR, więc na desktopie przycisk nie przenosi już z karty (zostaje link „Wyślij zaproszenie na WhatsApp”), a podpowiedź pod nim mówi wprost, co się stanie.
- Wysyłka idzie w `after()` (`next/server`), czyli po odpowiedzi dla rodzica: deklaracja jest już w bazie, a kliknięcie nie czeka na urządzenia kadry.
- Lista obecności (`/kalendarz/[id]/obecnosc`) dopisuje przy statusie powód zgłoszenia rodzica („Nieobecny · Choroba”) — trener od razu widzi, kogo dotyczy push, i wie dlaczego. Powód znika, gdy ostatni zapis mówi „obecny” (dziecko przyszło, trener poprawił zgłoszenie): u trenera i w panelu rodzica.

### Sprawdzenie wdrożenia push

```sql
-- 1. Czy migracja wjechała na bazę
select to_regclass('public.push_subscriptions') as push_subscriptions;

-- 2. Kto ma włączone powiadomienia i kiedy ostatnio je dostał
select user_id, created_at, last_used_at, user_agent
from public.push_subscriptions
order by created_at desc
limit 20;
```

Kolejność ma znaczenie: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` jest wkompilowany
w bundle, więc **najpierw** zmienne w Vercelu (Production + Preview), **potem**
redeploy, a na końcu test na urządzeniu. Lista kontrolna:

1. desktop (Chrome/Edge/Firefox) — „Włącz powiadomienia” → „Wyślij test” → alert systemowy, klik przenosi na `/`,
2. Android Chrome — push dociera także przy zamkniętej aplikacji,
3. iPhone (iOS 16.4+) — najpierw „Dodaj do ekranu początkowego”, potem karta w `/ustawienia`,
4. rodzic deklaruje nieobecność → kadra dostaje „Zgłoszona nieobecność: …”, a w bazie wypełnia się `last_used_at`,
5. zablokowanie zgody w przeglądarce pokazuje stan „zablokowane”, a „Wyłącz” usuwa wiersz z `push_subscriptions`,
6. `/instalacja` na telefonie: iPhone pokazuje kroki Safari i ostrzega o przeglądarce WhatsAppa, Android daje „Zainstaluj teraz”, a po instalacji karta zmienia się w „Talent jest już na ekranie głównym”,
7. `/kadra` → kafel pokrycia pokazuje realną liczbę rodziców z subskrypcją, a „Kopiuj wiadomość dla reszty” wkleja gotowy tekst,
8. karta zawodnika → „Wyślij zaproszenie na WhatsApp” otwiera czat z rodzicem i wypełnionym tekstem (sprawdź numer w podpisie pod przyciskiem), a bez numeru w karcie pojawia się podpowiedź „uzupełnij go w karcie zawodnika”.

Samouczek dla trenera jest też w PDF-ie: [`docs/samouczek-trenera.pdf`](docs/samouczek-trenera.pdf)
(źródło: `docs/samouczek-trenera.html`, generator: `node scripts/samouczek-pdf.mjs`).

Pełny plan wdrożenia (kolejność kroków, czego brakuje w Vercelu/GitHubie, rollback
i otwarte decyzje): [`docs/wdrozenie-push.md`](docs/wdrozenie-push.md).

> **Charakter dokumentu:** `docs/wdrozenie-push.md` to **zapis historyczny**
> z 2026-12-08 — plan, który został wykonany (deploy, para VAPID, auto-deploy).
> Aktualne liczby bierz z tego README, z
> [`docs/dokumentacja/`](docs/dokumentacja/README.md) oraz z komend
> `npm test` / `npm run check:migrations`.

### Deploy na produkcję

Push do `main` wdraża sam: `.github/workflows/deploy.yml` czeka na zielone
`CI` (`workflow_run`) i woła `vercel deploy --prod`. Sekrety
`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` **są już ustawione**
(2026-12-08 deploy z Actions przeszedł i przepiął `www.talentapp.pl`); bez nich
job kończy się `notice`, a deploy zostaje ręczny (`vercel --prod`). Deploy
ręcznie bez czekania na CI: `vercel --prod`. Nie klikaj „Redeploy” na starym
wdrożeniu — przebuduje stary commit; cofnięcie to `vercel rollback`.

## Bramki jakości

Poza `npm run lint`, `npm test` (Vitest), `npm run build` i Playwrightem CI uruchamia bramki, które łapią rzeczy niewidoczne dla testów jednostkowych:

```bash
npm run check:migrations          # wzorce w SQL (format nazw, ON CONFLICT ON CONSTRAINT …)
npm run check:rpc                 # każde `.rpc()`/`.from()` z kodu ma twórcę w migracjach
npm run check:migrations:drift    # pliki migracji w repo ↔ historia migracji w żywej bazie
npm run db:lint                   # plpgsql_check na ciałach funkcji w bazie
npm run types:check               # lib/supabase/database.types.ts nadąża za schematem
npm run check:budget              # budżet JS klienta (chunk / trasa / całość) po `npm run build`
```

| Bramka | Co łapie | Zachowanie bez dostępu do bazy |
| --- | --- | --- |
| `check:migrations` | nazwy plików, zduplikowane znaczniki czasu, `ON CONFLICT ON CONSTRAINT` na nieistniejącym ograniczeniu | działa zawsze (tylko pliki) |
| `check:rpc` | funkcję lub tabelę wołaną z kodu, której nie tworzy żadna migracja (typowe, gdy typy pochodzą z produkcji) | działa zawsze (tylko pliki) |
| `check:migrations:drift` | migracja w repo, której nie wykonano na bazie (kod już na `main`, baza jeszcze nie) | ostrzega i kończy się kodem 0 — forki bez sekretów nie są blokowane |
| `types:check` | rozjazd `database.types.ts` ze schematem (`select` kolumny, której nie ma) | jak wyżej |
| `db:lint` | błąd plpgsql w ciałach funkcji w bazie (martwa zmienna, zły typ, nieistniejąca kolumna) — `supabase db lint` z `plpgsql_check` | jak wyżej |
| `check:budget` | chunk > 550 KB, First Load JS trasy > 1000 KB lub cały JS klienta > 2950 KB | działa zawsze (czyta `.next/`) |

Typy bazy generuje się z żywej bazy, nie pisze ręcznie:

```bash
npm run types:db   # supabase gen types typescript → lib/supabase/database.types.ts (commit)
```

Do oglądania, co zjada budżet:

```bash
npm run analyze    # bundle-analyzer; raport w .next/analyze/*.html
```

**Workflow „Migracje DB”** (`.github/workflows/db-migrate.yml`) to ręczne `db push` z `workflow_dispatch`: wybierasz środowisko (`staging`/`production`), wpisujesz `APPLIKUJ` jako potwierdzenie, a workflow robi `supabase migration list`, wgrywa brakujące pliki i pokazuje listę po zmianie. Wymaga sekretów `SUPABASE_DB_URL` (produkcja) i `SUPABASE_DB_URL_STAGING`. Bramka `baza` w `ci.yml` używa tego samego `SUPABASE_DB_URL`, żeby wykryć rozjazd przed merge.


