# 07 — Testy i bramki jakości

## 1. Piramida testów

| Poziom | Narzędzie | Zakres | Komenda |
| --- | --- | --- | --- |
| Jednostkowe | Vitest 5 (`environment: node`) | czysta logika `lib/` | `npm test` |
| E2E | Playwright 1.63 (Chromium) | ścieżki w prawdziwej aplikacji + bazie | `npm run test:e2e` |
| Statyczne | TypeScript, ESLint | typy, reguły Next/React | `npx tsc --noEmit`, `npm run lint` |
| Bramki domenowe | skrypty Node | migracje, typy bazy, budżet bundla | `npm run check:*`, `types:check` |

Stan na 2027-01-01 (Sprint B — push dla rodzica, filtr typu w statystykach,
czas trwania wydarzenia, eksport raportów pod telefon, baza obiektów
sportowych z zakładką „Obiekty” w module Klub, kalendarz rodzica w układzie
„Opcji C”, pasek ogłoszeń kadry pod kartą „Dziś” i plan tygodnia do wydruku
dla trenera i rodzica z kodem QR i publikacją na WhatsAppie; scalenie zapytań
Pulpitu w jedno RPC i prefetch nawigacji po sygnale intencji; warmup z crona dla
`/rodzic`, odwołane zajęcia poza kafelkiem frekwencji miesiąca i sieć/kolejka
offline bez `setState` w efekcie): **123 pliki / 1435 testów jednostkowych,
wszystkie zielone** (`npm test`, ~2,7 s) oraz **20 specyfikacji Playwright**.

## 2. Testy jednostkowe (Vitest)

Konfiguracja: `vitest.config.mts` — alias `@` → katalog główny, `include`
`lib/**/*.test.ts` i `app/**/*.test.ts`, środowisko `node` (bez DOM).

| Plik | Testy | Co pilnuje |
| --- | --- | --- |
| `schemas.test.ts` | 30 | walidacja formularzy, daty, godziny, numery, hasła, zgody |
| `dashboard-prezentacja.test.ts` | 34 | kolory drużyn, odmiana „wydarzeń”, powitanie trenera po imieniu, typ wydarzenia, nadchodzące, frekwencja, dni listy mobilnej od dzisiaj, 3 dni mobile |
| `dates.test.ts` | 32 | strefa Europe/Warsaw, `isEventStartPassed`, formaty (też `Wtorek, 8 grudnia` i miesiąc z małej litery w `formatDataKrotka`), tydzień, `oknoSiedmiuDni` (`−3..+3`: środek, granice miesiąca/roku, luty przestępny, zmiana czasu, rozłączność kolejnych okien) |
| `inicjaly.test.ts` | 4 | inicjały do awatara bez numeru („Jan Nowak” → „JN”), wielkie litery, polskie znaki, puste nazwisko i spacje z formularza |
| `import-parser.test.ts` | 21 | separatory, nagłówki, błędy wierszy, normalizacja pozycji, CSV injection |
| `powiadomienia-tresci.test.ts` | 38 | treść push (nieobecność i obecność), tag per zawodnik / per wydarzenie, licznik zgłoszeń, okno deduplikacji 2 min (tylko obecność), adres obecności, cel testowego pusha (`/rodzic` dla rodzica) |
| `push.test.ts` | 13 | VAPID, TTL 12 h, 404/410, Sentry, `last_used_at`, brak kluczy |
| `sezon-para.test.ts` | 13 | gospodarz/gość, wynik z naszej perspektywy, normalizacja wyniku |
| `sezon-termin.test.ts` | 9 | „teraz” i termin wydarzenia w `Europe/Warsaw` (UTC na serwerze, północ, zmiana czasu), rozróżnienie meczu zaległego od zaplanowanego |
| `sezon-bilans.test.ts` | 8 | bilans z naszej perspektywy (W–R–P, bramki), sparingi osobno, `bilansLaczny()` — mecze + sparingi razem dla karty bilansu sezonu |
| `sezon-miesiace.test.ts` | 22 | domyślny miesiąc `/sezon` (bieżący / najbliższy nadchodzący / najnowszy), kolejność meczów (przyszły rosnąco: `10 sty` przed `31 sty`, przeszły malejąco, bieżący mieszany), odmiana „mecz/mecze/meczów” i „zaplanowany/zaplanowane/zaplanowanych”, miesiące od najbliższego, sąsiad na liście |
| `kalendarz-usuwanie.test.ts` | 7 | `filtrujUsuniete()`: usunięcie po `id`, seria po `cykl_id`, kumulacja, brak zbędnych przeliczeń |
| `kalendarz-usuwanie-kontrakt.test.ts` | 6 | strażnik przepływu usuwania: `onUsunieto` przed toastem, błąd nie zamyka modalu, `loading={isPending}`, modal → kafelek → przycisk, `router.refresh()` i chowanie w `KalendarzKlient` |
| `kalendarz-miesiac.test.ts` | 19 | siatka miesiąca, przesunięcie, domyślny dzień, filtr drużyn (siatka, kropki, liczniki) |
| `kolizje-wydarzen.test.ts` | 9 | ten sam slot dnia i godziny, normalizacja `HH:MM:SS`, komunikat |
| `theme-tokens.test.ts` | 23 | parytet tokenów w obu paletach, kontrast WCAG, szkło FAB-ów i szklanej kapsuły nawigacji (`--nav-glass-*`, jedno `blur(20px) saturate(180%)` + przebłysk `--nav-glass-sheen`, `--nav-bottom`, fallback 96%) |
| `deklaracje.test.ts` | 35 | statusy, powody, `etykietaPowoduNieobecnosci` (powód zgłoszenia przy statusie na liście trenera; „obecny”, brak powodu i śmieci → `null`), scalanie deklaracji z obecnościami (**ostatni zapis wygrywa**: rodzic po trenerze i trener po rodzicu, brak czasu lub remis → trener), widoczność pigułki |
| `powiadomienia-wysylka.test.ts` | 20 | kto dostaje push, wykluczenie zgłaszającego, licznik zgłoszeń przy obecności, best effort; `rodziceDruzyny()` — opiekunowie drużyny, deduplikacja rodzeństwa, pusta drużyna, błędy odczytu |
| `instalacja.test.ts` | 19 | platforma z `userAgent` (iPad udający Maca), przeglądarka wbudowana w WhatsAppa, kroki per platforma, treść wiadomości (oba systemy, brak „undefined”), obietnica powiadomień po instalacji |
| `platforma.test.ts` | 5 | `wykryjPlatforme()`: iPhone/iPad → `ios`, Android → `android`, Mac/Windows → `desktop`, `czyPlatformaMobilna()` i nazwa cookie `device` |
| `podzial-platform.test.ts` | 6 | strażnik podziału: `proxy.ts` → cookie `desktop/android/ios`, layout przekazuje `platforma` do `BottomNav`, osobne `MobilnaNawigacjaAndroid/Ios`, `DashboardAndroid/Ios` wybierane po `device`, brak starego `DashboardMobile` |
| `zaproszenia-mail.test.ts` | 10 | temat z nazwiskiem zawodnika, link w tekście i HTML, zdanie o przypisaniu do adresu, ważność linku, escaping danych z bazy (bez wstrzyknięcia `<script>`) |
| `email.test.ts` | 8 | payload i nagłówki Resenda, `EMAIL_FROM`, brak klucza = pominięcie bez Sentry, 422 i wyjątek sieci = Sentry bez rzucania, treść zaproszenia z `lib/zaproszenia-mail.ts` |

| `konta-rodzicow.test.ts` | 5 | kafel „Konta rodziców”: odmiana zdań (0, 1, część, komplet), procent z zaokrągleniem i bez dzielenia przez zero, ukrycie kafla przy komplecie i pustej kadrze |
| `whatsapp.test.ts` | 25 | numer → `wa.me`: kierunkowy PL z 9 cyfr, `00…` i zero wiodące, numer obcy bez zmian, odrzucanie śmieci i numerów spoza E.164, `formatujNumer` do podglądu, kodowanie treści (`%20`, `%0A`, polskie znaki), pierwszeństwo numeru z karty nad zgodą, link dla rodzica (zaproszenie + instrukcja, brak „undefined”), podpowiedź pod przyciskiem per platforma (telefon vs WhatsApp Web), `linkWhatsAppUdostepnij()` — `wa.me/?text=` bez numeru (udostępnianie planu tygodnia na grupę) i `null` dla pustej treści |
| `okresy-wolne.test.ts` | 14 | zakresy, `okresDlaDnia`, sortowanie, opis, grupowanie „po jednym wierszu na drużynę”, etykieta drużyn |
| `pulpit-liczniki.test.ts` | 16 | trzy osobne kółka frekwencji z samymi liczbami i dwoma rozmiarami `sm`/`md` (deklaracje + obecności, wszystkie trzy liczby także z zerem), lista dni mobilnych od dzisiaj, rewalidacja po zapisie trenera i rodzica |
| `karta-dzis.test.ts` | 13 | karta „Dziś” na pulpicie mobilnym: ramka akcentowa i cień z tokenów, nagłówek na gradiencie z tekstem czytelnym w obu motywach, liczba wydarzeń z odmianą, dzień wolny zamykający kartę w nagłówku, separator zamiast kafelka w kafelku, cel dotyku 44 px z `truncate` tylko na tytule, jedna pigułka frekwencji, pozostałe dni bez akcentu |
| `pulpit-desktop-okno.test.ts` | 12 | pulpit desktopowy: okno 7 dni wyśrodkowane na dniu (`oknoSiedmiuDni`, `?w=` przesuwa środek), zakres RPC zależny od urządzenia (desktop = 7 dni, mobile = pon–niedz), jedno scalone wywołanie `get_treningi_z_frekwencja` zamiast czterech, przygaszone minione dni i akcent „DZIŚ” na tokenach, „Wróć do dziś” poza bieżącym oknem, karta „DZISIAJ” tylko z wydarzeniami i między siatką a dolnymi kartami, „Nadchodzące” od jutra (bez dublowania), oba warianty mobilne (`DashboardAndroid`/`DashboardIos`) dostają tydzień pon–niedz |
| `pulpit-zapytania.test.ts` | 12 | scalenie okien Pulpitu w jedno RPC (`scalonyZakres`) i lokalny podział wyniku (`podzielTreningi`): granice dzień włącznie/wyłącznie, „Nadchodzące” od dnia po widoku, „do sprawdzenia” 30 dni wstecz, miesiąc tylko aktywnej drużyny (filtr po mapie `id → drużyna_id`), kolejność wierszy z RPC, odwołane zajęcia poza kafelkiem frekwencji miesiąca (w siatce i „do sprawdzenia” zostają) |
| `pulpit-prefetch.test.ts` | 12 | strażnik cichego wejścia na `/dashboard`: każdy `<Link>` Pulpitu ma `prefetch={false}`, nawigacja trenera (pasek boczny + kapsuła Android/iOS) nie odpala automatycznego prefetchu (tylko `router.prefetch()` po sygnale intencji), jedno RPC i jedno zapytanie o `zawodnicy` na żądanie, ogłoszenia i liczniki w rundach równoległych |
| `supabase/proxy.test.ts` | 15 | warmup z crona (cron-job.org) dla `/dashboard` **i** `/rodzic` na poziomie `updateSession`: brak nagłówka `x-warmup-key` → `307` na `/auth/login`, błędny klucz → `307`, poprawny `WARMUP_SECRET` → `200` bez wołania Supabase Auth, brak sekretu w env → `307` (fail-closed), `POST` nigdy nie omija auth, podszyty `x-talent-warmup` usuwany w `proxy()`, `/rodzic/kalendarz` nie jest trasą warmupu; `warmup.test.ts` (15) pilnuje dodatkowo źródła: layouty `(app)`/`(rodzic)` i strony `/dashboard`/`/rodzic` sprawdzają nagłówek **przed** odczytem sesji i oddają `data-warmup="ok"` |
| `rodzic-czas.test.ts` | 7 | „trwa / dziś / jutro / za N dni” w Warszawie |
| `swieta.test.ts` | 6 | święta stałe i ruchome, Wigilia od 2025 |
| `obecnosc-naglowek.test.ts` | 5 | spójność nagłówka listy obecności |
| `obecnosc-odhaczanie.test.ts` | 4 | tap w zaznaczony status cofa wpis trenera, a deklaracji rodzica nie rusza |
| `obecnosc-synchronizacja.test.ts` | 18 | lista obecności bez plakietek „od rodzica”/„od trenera” i bez kasowania zgłoszeń (brak `usunDeklaracjeRodzica` i `lib/deklaracje-kadra.ts`), powód zgłoszenia przy statusie (`powod` z deklaracji → wiersz), przeliczanie wierszy po nowych danych z serwera (`sygnatura`, `wToku`), oba źródła w `ostatniZapis`, `AutoOdswiez` (co 20 s, `visibilitychange`/`focus`/`online`, etykieta przycisku) i jego obecność na obu ekranach rodzica, a także status u rodzica z ostatniego zapisu (korekta trenera podświetla jego decyzję i plakietkę na karcie dziecka, powody zostają przy własnej — **widocznej** — nieobecności, więc znikają, gdy trener zapisał „obecny”) |
| `statusy-obecnosci.test.ts` | 5 | mapowanie 4 statusów bazy na 2 stany UI |
| `druzyny-role.test.ts` | 4 | właściciel = admin, `rodzic` nie awansuje |
| `start-splash.test.ts` | 11 | statyczny splash: krzywe zgodne z `public/wordmark-bold.svg`, brak `<text>`/fontu, kolory z tokenów, cache `/start`, jasne tło splashu przy ciemnym kaflu ikony |
| `topbar-motyw.test.ts` | 4 | brak przełącznika motywu w TopBarze |
| `marka-aplikacji.test.ts` | 20 | szkielet ładowania zamiast logo (pulpit i fallback sekcji, także na telefonie), szkielet Ustawień, powitanie po imieniu, pływająca dolna nawigacja w obu wariantach (Android/iOS), ikony PWA: ciemny kafel + biała litera + zielona kropka, kolory równe tokenom ciemnej palety `@theme` |
| `logo-druzyny.test.ts` | 3 | pełne wypełnienie logo klubu i sygnetu `t.` (ciemny kafel w 100% viewBox, biała litera, zielona kropka); herb nie dubluje się w przełączniku drużyny (`TopBar` — drużynę znaczy kropka `getKolorDruzyny`) ani przy powitaniu na desktopie |
| `ikony-png.test.ts` | 6 | strażnik ikon „na pikselach” (własny dekoder PNG na `zlib`): iOS i Android `any`/`maskable` to nieprzezroczysty PNG w RGB (bez kanału alfa, narożniki = ciemny kafel), wymiary 1:1 z manifestem, czysto biała litera o kontraście ≥ 12:1 i żywa zielona kropka, `maskable` i `monochrome` w kole bezpiecznym 40% boku, `monochrome` z przezroczystym tłem, kopia `public/apple-touch-icon.png` identyczna z `app/apple-icon.png`, `badge-72.png` nietknięty (pin SHA-256) i nieobecny w generatorze ikon |
| `theme-literals.test.ts` | 1 | brak literalnych kolorów w komponentach |
| `raport-udostepnij.test.ts` | 16 | tekstowe podsumowanie raportu do „Udostępnij podsumowanie”: widok trenera (1 drużyna) i kierownika (cały klub), format TOP 3, 0 odbytych zajęć bez `NaN%` i bez pustej sekcji TOP 3, odmiana „1 osoba / 2 osoby / 5 osób” i „1 zajęcie / 4 zajęcia / 5 zajęć”, brak słowa „dotacja” i surowych identyfikatorów, stopka `Wygenerowano w talentapp.pl` |
| `komunikat-wydarzenia.test.ts` | 6 | „Kopiuj na WhatsApp”: data, godzina, typ po polsku, powód odwołania, brak `null` i surowego typu, link do panelu rodzica; treść pusha presetu „1-klik na boisku” |
| `ogloszenia.test.ts` | 17 | ogłoszenia drużyny: wygasanie i sortowanie, limit 3 na panelu, `wygasaZaDni()`, `opisWaznosci()`, `tytulOgloszenia()` (pierwsza linia, skrót do 60 znaków), `cialoOgloszenia()`, `dataOgloszenia()` w `Europe/Warsaw` (wieczorne wpisy nie cofają dnia), licznik „Wyświetlone: X / Y rodziców” (`policzWyswietlenia()`, `etykietaWyswietlen()`), stan „przeczytane” z `localStorage` (`wczytajPrzeczytane()` odporny na śmieci, `oznaczPrzeczytane()` bez mutacji, `liczbaNieprzeczytanych()`), tekst na WhatsApp; `dodajOgloszenieSchema` (1–280 znaków, UUID drużyny, termin 1–30 dni, `zasieg` `druzyna`/`wszystkie`) |
| `obiekty.test.ts` | 31 | obiekty sportowe (`public.obiekty`): `obiektSchema` (trim nazwy, limity 2–80/200/500, `maps_url` tylko `https://`, `javascript:` i `http://` odrzucone) i `obiektDodajSchema` (niepusta lista unikalnych UUID drużyn), `rozwiazMiejsceWydarzenia()` — para (`obiekt_id`, `miejsce`) z kanoniczną nazwą obiektu, własny tekst i odrzucenie obiektu z obcej drużyny, zerowanie `obiekt_id` po ręcznej edycji tekstu, sortowanie (domowy → alfabetycznie) i filtrowanie po nazwie/adresie, `podsumujDodawanieObiektu()` (duplikat `23505` przy jednej drużynie = błąd, przy wielu = pominięcie z podsumowaniem), filtr listy w zakładce Klub (`filtrujObiektyDruzyny()`, `normalizujFiltrObiektow()` — obce `?druzyna=` wraca do „wszystkie”), strażnicy źródeł: RLS tylko dla kierownika, `requireTeamRole(['admin'])` w pętli po drużynach, `enforceRateLimit`, wpisy `create_obiekt`/`update_obiekt`/`delete_obiekt`, brak `<datalist>` w `PoleMiejsca` i brak osobnej podstrony `/druzyny/[id]/obiekty` |
| `komunikacja-rodzic.test.ts` | 8 | dopiska przy deklaracji (`notatka` max 100, brak pola nie kasuje treści), tagi `Spóźni się` / `Wcześniejsze wyjście`, szybki kontakt: numer tylko przy zgodzie, akcje `Zadzwoń` / `SMS` / `WhatsApp` i fallback na e-mail, preset „1-klik na boisku” z tagiem zmiany planu |
| `raport-eksport-mobile.test.ts` | 18 | strażnik eksportu pod telefon: pasek `/statystyki` to `grid-cols-2` z `PDF (A4)` i `Porównaj` bez CSV (cele 44 px, `touch-manipulation`), desktop trzyma `Porównaj kwartały` / `CSV` / `Podgląd PDF (A4)`, CSV w `/klub` ukryty klasą `hidden md:inline-flex`, pasek `druk-ukryj` z „Wróć” + drukiem + udostępnianiem w obu widokach wydruku, `overflow-x-clip` strony i `overflow-x-auto print:overflow-visible` tabel, brak bibliotek do binarnych PDF-ów |
| `nawigacja.test.ts` | 6 | podświetlenie dolnej nawigacji: trasa i jej podstrony, alias `/zawodnicy/...` → Kadra, granica po ukosnej, brak ścieżki |
| `zakres-dat.test.ts` | 19 | logika jednego kalendarza zakresu (`components/ZakresDat.tsx`): pierwszy klik ustawia początek, drugi domyka zakres, trzeci zaczyna nowy, klik przed początkiem zamienia końce miejscami, liczba dni liczona w UTC (przetrwa zmianę czasu), zaznaczanie i brzegi zakresu, odmiana „1 dzień / 2 dni / 5 dni”, gotowość zakresu |
| `zaproszenia.test.ts` | 15 | kontakt zaproszenia (e-mail, numer albo oba, nigdy nic), normalizacja numeru przed CHECK-iem bazy, maskowanie numeru na stronie zaproszenia |
| `csp.test.ts` | 14 | kształt nagłówka CSP (średniki, brak nieescapowanych cudzysłowów), dyrektywy per środowisko, nonce |
| `errors.test.ts` | 16 | surowy tekst z bazy nie wychodzi do UI (`42703`, `PGRST205`, nazwy tabel i ograniczeń), rozpoznane błędy mają polskie komunikaty |
| `akcje-komunikaty.test.ts` | 3 | strażnik odpowiedzi akcji: brak interpolacji `${x.message}` w `app/**/actions.ts` oraz `aktualizujTrening` zwracające `{ error }` zamiast rzucać (wyjątek z Server Action ma w produkcji zamaskowaną treść) |
| `use-server-exports.test.ts` | 4 | pliki z `'use server'` (skan `app/`, `components/`, `lib/`) eksportują wyłącznie funkcje `async` i typy — obiekt w eksporcie wywala build produkcyjny błędem `invalid-use-server-value` (incydent: `PRESETY_INFORMACJI` w `app/(app)/kalendarz/actions.ts` na trasie `/kalendarz/[id]/edytuj`) |
| `presety-informacji.test.ts` | 2 | presety „1-klik na boisku” (`lib/presety-informacji.ts`): oba klucze z niepustym dopiskiem, każdy mieści się w limicie 500 znaków `treningi.notatki` |
| `pasek-ogloszen-kadry.test.ts` | 9 | pasek ogłoszeń kadry (`lib/ogloszenia.ts` → `pasekOgloszenKadry()`): 0 aktywnych = nic, 1 = tytuł + `Drużyna · Ważne do 08.01`, 3 = tytuł najnowszego + pigułka `+2` i `Łącznie 3 aktywne · dotknij, aby zarządzać`, odmiana `aktywnych` od 5, `aria-label`; strażnik układu: jeden wiersz (bez wariantu `blok`), bez pigułki „Zarządzaj”, `min-h-[44px]`, data ważności nieucinana, pasek POD kartą „Dziś” (mobile i desktop, nigdy nad powitaniem) |
| `plan-tygodnia.test.ts` | 14 | plan tygodnia (`lib/plan-tygodnia.ts`): tydzień pon.–nd. i powrót do bieżącego przy złej dacie, etykieta PL (także przez granicę miesiąca/roku), link z `?tydzien`/`?druzyna`, legenda tylko z obecnych typów, brak placeholderów `[RYWAL]`/`[GODZINA]`, wiadomość WhatsApp (kropki typów, uwagi, `ODWOŁANE`, link do panelu), `wa.me/?text=`, kod QR = `https://www.talentapp.pl/rodzic/kalendarz` (stała + generator + plik SVG w `public/`), kolumna `Notatki trenera` tylko dla trenera, rodzic pyta wyłącznie o drużyny dzieci, przycisk „Plan tygodnia (PDF / Druk)” na `/rodzic` |
| `plan-tygodnia-arkusz.test.ts` | 5 | render wspólnego arkusza A4 (`renderToStaticMarkup`): rodzic bez „Notatki trenera”, trener z kolumną, stopka z prawdziwym QR (`/qr-rodzic-kalendarz.svg`) i pełnym adresem, niepełny mecz bez placeholderów i „null”, herb tylko gdy klub go ma + `talent.` po prawej, karty dni przed stopką, `print:` bez kolorów |
| `limity.test.ts` | 9 | rate limit i rozmiar ciała akcji: normalna praca, **awaria limitera blokuje zapis** (fail-closed), limit 3 MB |
| `profil.test.ts` | 9 | `rozbijPelneImie` — konto z rejestracji ma tylko `full_name`, formularz czyta `imie`/`nazwisko` |
| `profil-akcje.test.ts` | 10 | jedno źródło prawdy dla profilu: jedna akcja i jeden formularz, te same rewalidacje dla `/profil` i `/ustawienia`, `/profil` jako przekierowanie, przeniesione sekcje zgód/eksportu w Ustawieniach |
| `wydajnosc-lacze.test.ts` | 10 | strażnicy szybkości na LTE: `staleTimes.dynamic`, leniwe Sentry, `<Link>` w dolnej nawigacji (prefetch po sygnale intencji, nie automatyczny), Navigation Preload w SW, brak kaskady w panelu rodzica, `overflow-x: clip` (a nie `hidden`, które robi z `<body>` drugi kontener przewijania) |
| `obecnosc-ekran.test.ts` | 7 | neutralne przyciski ✓/✗ (bez gradientu i cienia), brak wyboru drużyny na ekranie obecności |
| `obecnosc-powrot.test.ts` | 7 | `powrotZObecnosci()` / `linkObecnosci()`: znane miejsca powrotu, wartości spoza listy → kalendarz |
| `sw-start-tylko-html.test.ts` | 5 | `/start` cache'owane tylko dla nawigacji dokumentu i odpowiedzi `text/html` (incydent: surowy payload RSC zamiast splashu na iPhone) |
| `retencja-zaproszen.test.ts` | 4 | okresy retencji zaproszeń zgodne z Polityką prywatności, granice liczone deterministycznie |
| `rodzic-pulpit.test.ts` | 4 | powitanie bez imienia („Cześć, tata!” brzmiało jak pomyłka), powody nieobecności tylko przy widocznej nieobecności |
| `notatka-wydarzenia.test.ts` | 4 | notatka wydarzenia (`treningi.notatki`) widoczna dla rodzica: etykieta „Informacja dla rodziców / notatka” w obu formularzach trenera, kolumna w każdym zapytaniu `lib/rodzic.ts`, ten sam blok na trzech ekranach rodzica |
| `push-rodzica.test.ts` | 4 | etap 1 pusha dla rodzica: `PushToggle` w `/rodzic/ustawienia` z blokadą tylko dla demo, link do `/instalacji` przy iOS, brak sprawdzania roli w akcjach, testowy push z celem `/rodzic` |
| `auth-utils.test.ts` | 3 | `requireTeamRole` bez trzech round-tripów: jedno `getUser()` i jedno zapytanie o rolę |
| `auth/logowanie-haslem.test.ts` | 13 | logowanie e-mailem i hasłem po incydencie z iPhone PWA (200 z `/auth/v1/token` i formularz wiszący na „Logowanie...”): po sukcesie **twarda** nawigacja `window.location.assign` na `?next=` (a nie `router.push` + `router.refresh`), obcy host w `next` → `/dashboard`, brak nawigacji przy błędzie i przy wyjątku (także synchronicznym) z `signInWithPassword`, wyjątek z samej nawigacji kończy się komunikatem „odśwież stronę”, domyślnym `assign` jest `window.location.assign`; `przekierujTwardo()` (wspólne z rejestracją) woła `assign` i zwraca `false` zamiast rzucać, gdy przeglądarka odrzuci nawigację |
| `auth/safe-redirect.test.ts` | 11 | `safeNext()`: ścieżki relatywne i pełne URL-e z białej listy, blokada obcego hosta, `//`, `/\`, `javascript:`, `data:`, `vbscript:`; `getPendingTeamInvitePath()` odbudowuje zaproszenie tylko z 64-hex tokenu; `zbudujEmailRedirectTo()` dokleja `next` do `/auth/confirm` i sprowadza niebezpieczne wartości do `/dashboard` |
| `auth/cel-po-potwierdzeniu.test.ts` | 10 | wybór celu w `/auth/confirm` (incydent: rodzic po potwierdzeniu maila lądował na pustym pulpicie): biała lista typów OTP, domyślne cele (`recovery` → nowe hasło, `email_change`/`email` → profil), priorytet `?next=` → `pending_team_invite_token` → `/dashboard`, brak open redirectu i brak pętli na sam `/auth/confirm` |
| `auth/ciasteczko-zaproszenia.test.ts` | 11 | ciasteczko `pending_invite_next`: kanoniczna ścieżka `/zaproszenia/<64 hex>` (query/hash obcinane), TTL 30 min + `Path=/` + `SameSite=Lax`, `Secure` tylko na HTTPS, odrzucanie obcego hosta i `javascript:`, uszkodzone kodowanie procentowe = brak wartości; strażnik integracji: rejestracja (e-mail i Google) zapisuje ciasteczko, akceptacja je kasuje, login/reset przenoszą `next` |
| `auth/potwierdzenie-email.test.ts` | 18 | orkiestracja `/auth/confirm`: `next` z linku, fallback ciasteczka, odbudowa z metadanych, `code` (PKCE), błąd `verifyOtp` przy istniejącej sesji = sukces (podwójny `POST /verify`), retry `getUser()` po 200 ms, błąd bez sesji → `/auth/error` z zachowanym `next` i `powod=link`, brak open redirectu, typ spoza białej listy nie leci do Supabase, wyjątek sieci nie wywala trasy |
| `auth/confirm-transport.test.ts` | 5 | strażnik transportu: brak route handlera w `/auth/confirm`, strona renderuje `method="post"` na `/auth/confirm/verify` i nie dotyka Supabase/`verifyOtp`, endpoint eksportuje POST (nie GET), redirect 303, czyta ciasteczko zaproszenia |
| `sw-auth-bez-cache.test.ts` | 4 | `public/sw.js`: twardy bypass `/auth/*` i `/zaproszenia/*` na początku `fetch` — przed sprawdzeniem metody, `/start`, preloadem i jakimkolwiek `respondWith`/cache, żądania inne niż GET też kończą się gołym `return`, brak pre-cache tras auth, `CACHE_NAME` v19 |
| `auth/callback-oauth.test.ts` | 11 | orkiestracja `/auth/callback`: brak kodu, `flow_state_not_found` bez sesji → `/auth/error` z `next`, błąd wymiany przy aktywnej sesji = sukces (zdublowane żądanie), pojedyncze `exchangeCodeForSession`, zapis zgody, zaproszenie z metadanych, bezpieczny `next` |
| `app/auth/callback/route.test.ts` | 6 | route handler `/auth/callback` na atrapie Supabase: zdublowane żądanie z aktywną sesją → redirect do aplikacji, wszystkie `Set-Cookie` z `setAll` na finalnym `NextResponse.redirect`, błąd bez sesji → `/auth/error?error=flow_state_not_found&next=…`, ekran błędu (bez `setAll`) też ma `Cache-Control: no-store`. `lib/oauth-kanoniczny-host.test.ts` pilnuje dodatkowo kanonicznego hosta w `proxy.ts` i blokady dwukliku przycisku Google (`useRef`, zwolnienie tylko przy błędzie) |
| `install-prompt.test.ts` | 10 | wyścig `beforeinstallprompt` z hydratacją: odczyt `window.__deferredInstallPrompt` sprzed hydratacji, reakcja na `talent:install-prompt-ready`, przechwycenie spóźnionego zdarzenia z `preventDefault`, zerowanie po `prompt()` (akceptacja i anulowanie), `appinstalled`/`talent:app-installed`, obecność early listenera i kolejność skryptów w `app/layout.tsx`, wspólny hook w karcie i na `/instalacja` (bez lokalnych nasłuchów) |
| `ids.test.ts` | 2 | `czyUuid` przepuszcza wyłącznie poprawny UUID (żadnego `1 OR 1=1`) |

Zasady pisania testów:

- testuj **czyste funkcje**, nie komponenty (brak `jsdom` w konfiguracji),
- wstrzykuj zależne od czasu (`teraz`, `oknoMs`) zamiast czekać,
- mockuj `@/lib/supabase/*`, `web-push` i Sentry — nie łącz się z bazą,
- nazwy testów po polsku, opisują zachowanie („trzyma wiadomość 12 godzin”).

## 3. Testy E2E (Playwright)

Konfiguracja: `playwright.config.ts` — `testDir: ./tests`, jeden worker,
retry 0 w CI (lokalnie też 0), trace przy pierwszym retry, screenshot i wideo
przy błędzie, locale `pl-PL`, strefa `Europe/Warsaw`, auto-start `npm run dev`.

| Spec | Co sprawdza |
| --- | --- |
| `01-login.spec.ts` | błędne dane pokazują błąd; poprawne logowanie → dashboard |
| `02-kadra.spec.ts` | lista, dodawanie zawodnika, wyszukiwarka, sortowanie |
| `03-kalendarz.spec.ts` | ładowanie, zmiana miesiąca, dropdown, formularz, modal dnia |
| `04-obecnosc.spec.ts` | wejście w listę obecności pierwszego treningu |
| `05-auth-guard.spec.ts` | przekierowanie na login dla chronionych ścieżek |
| `06-statystyki.spec.ts` | widok statystyk i zmiana okresu |
| `07-sezon.spec.ts` | gospodarz po lewej, wynik z naszej strony, max 2 cyfry, karta bilansu bez „Skuteczności” i pasek miesięcy (`Wszystkie` z `aria-pressed`; testy włączają ten tryb, bo wydarzenia powstają w losowych miesiącach 2030+) |
| `08-trening-crud.spec.ts` | dodanie treningu; blokada kolizji tej samej godziny |
| `09-obecnosc-zapis.spec.ts` | zapis listy obecności + toast |
| `10-import-csv.spec.ts` | podgląd importu z wklejonego CSV |
| `11-responsywnosc.spec.ts` | dolna nawigacja, brak sidebaru, nagłówek kalendarza (na telefonie podsumowanie w osobnym wierszu, na desktopie cała belka w jednym wierszu z podsumowaniem, okresami wolnymi i „Dodaj”), pasek miesiąca i kratki dni na 360–412 px |
| `12-motyw.spec.ts` | przełącznik, zapamiętywanie, systemowy, kontrast, brak przełącznika poza Ustawieniami |
| `13-rodzic-deklaracje.spec.ts` | deklaracja rodzica trafia do trenera, ale nie wymaga decyzji; trener widzi ją jako zwykły status (bez plakietek) razem z powodem zgłoszenia, koryguje tapnięciem (powód znika — także u rodzica) i cofa własny wpis (powód wraca) — zgłoszenie rodzica zostaje nietknięte, a rodzic ma przycisk „Odśwież” |
| `14-rodzic-ustawienia.spec.ts` | dolna nawigacja i komplet kart ustawień |
| `15-rodzic-szybka-obecnosc.spec.ts` | deklaracja obecności/nieobecności jednym kliknięciem |
| `16-start-splash.spec.ts` | ekran startowy `/start` (wordmark, brak migotania) |
| `17-rodzic-kalendarz.spec.ts` | kalendarz rodzica pokazuje okres wolny i święta tak samo jak u trenera |
| `18-android-modal-back.spec.ts` | Android: systemowy wstecz zamyka modal dnia i zostaje w kalendarzu, „Dodaj wydarzenie” z modala nie jest cofane przez cleanup historii, X usuwa wpis historii, tekst pomocniczy statystyk min. 12 px, obecność zapisana offline czeka w kolejce, filtr drużyn ma cele dotykowe 44 px |
| `19-topbar-druzyny.spec.ts` | przełącznik drużyny w TopBarze: menu i przejście na `/druzyny`; mobilny Pulpit (390×844) nie renderuje paska z wyborem drużyny, a `/kadra` nadal go ma |
| `20-arkusz-wiecej.spec.ts` | arkusz „Więcej” na 360×740 i 390×844: każda pozycja w całości widoczna (także ostatnia „Ustawienia” nad kapsułą), `elementFromPoint` trafia w link (nie w tło ani kapsułę), każda pozycja nawiguje na właściwą trasę i zamyka arkusz (także bieżąca trasa), zamknięcie „×”, tapnięciem tła i Escape; sekwencja „Więcej → Sezon → Pulpit/Kadra/Plan/Dane” (360×640, 360×740, 390×844) nie otwiera arkusza ponownie — brak dialogu i tła, `aria-expanded="false"`, zaznaczona wybrana zakładka (`aria-current="page"`), dokument odblokowany do przewijania |

Pomocnicze pliki: `tests/helpers.ts` (logowanie, wspólne selektory),
`tests/rodzic-dane.ts` (tworzy i sprząta konto rodzica, dziecko, drużynę,
trening oraz opcjonalny okres wolny przez `service_role`).

Uruchamianie w CI wymaga trzech sekretów: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Bez nich workflow **pomija** E2E (warning + podsumowanie), zamiast malować
pipeline na czerwono.

> **Stan repozytorium (2026-12-10):** tych sekretów nie ma, więc E2E w CI się
> nie wykonuje, a bramki bazowe (`check:migrations:drift`, `types:check`,
> `db:lint`) kończą się warningiem `exit 0`. Zielony `CI` nie potwierdza
> zgodności bazy z repo — szczegóły i lista do dodania:
> [`09-znane-rozbieznosci.md` §10](09-znane-rozbieznosci.md).

## 4. Bramki jakości

| Bramka | Komenda | Co czyta | Czerwona, gdy | Bez sekretów |
| --- | --- | --- | --- | --- |
| Lint | `npm run lint` | wszystkie pliki | naruszenie ESLint | działa |
| Testy jednostkowe | `npm test` | 123 pliki / 1435 testów | nieudana asercja | działa |
| Migracje (statyczne) | `npm run check:migrations` | `supabase/migrations/*.sql` | zła nazwa pliku, duplikat timestampu, `ON CONFLICT ON CONSTRAINT` na nieistniejącym ograniczeniu, funkcja `SECURITY DEFINER` bez `SET search_path` | działa |
| Pokrycie RPC/tabel | `npm run check:rpc` | `.rpc()`/`.from()` w `app/`, `components/`, `lib/` vs migracje | kod woła funkcję/tabelę, której nie tworzy żadna migracja (np. bo jest tylko na produkcji) | działa |
| Typy | `npx tsc --noEmit` | cały TS + `database.types.ts` | błąd typu (także kolumna, której nie ma w bazie) | działa |
| Build | `npm run build` | kod + placeholdery env | błąd kompilacji/prerenderingu | działa |
| Budżet bundla | `npm run check:budget` | `.next/static/chunks` **po** buildzie | chunk > 550 KB, First Load JS trasy > 1000 KB lub suma > 2950 KB | działa |
| Dryf migracji | `npm run check:migrations:drift` | `supabase migration list` vs pliki | migracja w repo, której nie ma w bazie | exit 0 + ostrzeżenie |
| Typy vs schemat | `npm run types:check` | żywy schemat vs `database.types.ts` | plik starszy niż schemat | exit 0 + ostrzeżenie |
| Lint funkcji w bazie | `npm run db:lint` | `supabase db lint` (`plpgsql_check`) na funkcjach w bazie | błąd plpgsql w ciele funkcji (zły typ, nieistniejąca kolumna) | exit 0 + ostrzeżenie |
| E2E | `npm run test:e2e` | żywa aplikacja + baza | któryś test | workflow pominięty |

Świadoma decyzja: bramki bazodanowe **nie wywalają** builda bez sekretów, żeby
forki i PR-y z zewnątrz były zielone. Na `main` (sekrety ustawione) pilnują
naprawdę.

## 5. CI i workflow

| Workflow | Plik | Wyzwalacz | Co robi |
| --- | --- | --- | --- |
| `CI` — job `Type check & Build` | `.github/workflows/ci.yml` | push/PR do `main`/`master` | lint → testy → `check:migrations` → `check:rpc` → `tsc` → build (placeholder env) → `check:budget` |
| `CI` — job `Baza (migracje + typy)` | j.w. | j.w. | `check:migrations:drift` + `types:check` + `db:lint` na `SUPABASE_DB_URL` |
| `E2E` | `.github/workflows/e2e.yml` | push/PR/`workflow_dispatch` | sprawdza sekrety, tworzy `.env.local`, konto testowe, Playwright, raport |
| `Deploy (Vercel)` | `.github/workflows/deploy.yml` | `workflow_run` po zielonym CI lub ręcznie | `vercel deploy --prod` (bez sekretów kończy się `notice`) |
| `Migracje DB` | `.github/workflows/db-migrate.yml` | ręcznie (`workflow_dispatch`) | `supabase db push` na `staging`/`production` po wpisaniu `APPLIKUJ` |

Kolejność w CI ma znaczenie: `check:budget` czyta `.next/`, więc musi iść
**po** `npm run build`. Supabase CLI i Vercel CLI są przypięte do konkretnych
wersji (2.122.0 i 65.7.0), bo `latest` potrafi wskazać wydanie wstępne.

## 6. Budżet bundla i wydajność

- Limity: chunk ≤ **550 KB**, First Load JS trasy ≤ **1000 KB**, cały JS klienta ≤ **2950 KB**
  (2900 → 2950 KB po rozbudowie `/statystyki` — własny chunk trasy to ~42 KB).
- Po przekroczeniu: `npm run analyze` (raport `.next/analyze/*.html`) i szukanie
  najcięższych importów; typowi podejrzani: `lucide-react` (jest
  optymalizowany), `@supabase/supabase-js`, duże komponenty klienckie.
- Landing: `npm run perf:landing` mierzy FCP, LCP, CLS i transfer na Slow 4G
  z 4× throttlingiem CPU; budżety `LCP_BUDGET_MS=2500`, `CLS_BUDGET=0.1`,
  kod wyjścia 1 przy przekroczeniu.
- Wynik referencyjny z notatki: FCP/LCP ≈ 0,6–0,8 s, CLS ≈ 0,02, ~143 KB
  w 2 żądaniach (HTML + fonty).
- Start PWA: `npm run perf:start` mierzy `/start` → widoczny nagłówek pulpitu,
  FCP/LCP, liczbę dokumentów po drodze i stan service workera (`BEZ_SW=1`
  wyrejestrowuje workera, `APP_EMAIL`/`APP_HASLO` mierzą ścieżkę zalogowaną).
  To dolna granica: Chromium trzyma workera ciepłego, więc zimny start po
  uśpieniu telefonu widać tylko na urządzeniu.

## 7. Checklista przed PR

```bash
npm run lint && npm test && npx tsc --noEmit
npm run build && npm run check:budget
```

Przed mergem do `main` dodatkowo:

```bash
npm run check:migrations
npm run check:migrations:drift
npm run types:check
npm run db:lint
```

Zmiana w UI (kalendarz, obecność, rodzic, motyw) → `npm run test:e2e`
(przynajmniej odpowiedni spec). Zmiana w bazie → migracja + `types:db` + commit
typów.

## 8. Ograniczenia testów

- E2E chodzi na **żywej bazie** (nie na mockach) i nie jest w pełni izolowane:
  specyfikacje dzielą konto trenera, więc kolejność i stan danych mają znaczenie.
  Dlatego `workers: 1` i `fullyParallel: false`.
- Testy jednostkowe nie renderują komponentów (brak `jsdom`) — wygląd pilnują
  Playwright i przeglądarka.
- `test:e2e` nie jest częścią joba `quality`: brak sekretów powoduje pominięcie,
  a nie porażkę. Zielony `CI` nie oznacza więc, że E2E się wykonało.
