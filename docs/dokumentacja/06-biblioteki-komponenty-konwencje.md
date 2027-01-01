# 06 — Biblioteki, komponenty i konwencje

## 1. Moduły `lib/`

`lib/` to cała logika domenowa. Zasada: moduł albo jest **czysty** (bez
Supabase/Reacta, testowalny w Vitest), albo **serwerowy** (`import 'server-only'`)
i wtedy nigdy nie trafia do bundla przeglądarki.

### 1.1 Dostęp do danych i sesji

| Plik | Rola |
| --- | --- |
| `lib/supabase/server.ts` | `createClient()` z cookies — Server Components i akcje; typowany `Database` |
| `lib/supabase/client.ts` | `createBrowserClient()` — komponenty klienckie |
| `lib/supabase/admin.ts` | `createAdminClient()` na `SUPABASE_SERVICE_ROLE_KEY`; **omija RLS**, tylko serwer |
| `lib/supabase/proxy.ts` | odświeżanie sesji w proxy, biała lista ścieżek publicznych, `getClaims()` |
| `lib/supabase/database.types.ts` | **generowane** typy bazy — nie edytować ręcznie |
| `lib/auth.ts` | `getAuthUser()` / `getAuthUserId()` — weryfikacja JWT z `cache()` |
| `lib/auth-utils.ts` | `requireTeamRole(druzynaId, allowedRoles)` — rola + redirect |
| `lib/auth/safe-redirect.ts` | `safeNext()` (anty-open-redirect), `getPendingTeamInvitePath()` |
| `lib/auth-akcje.ts` | `wyloguj()` wspólne dla obu paneli |
| `lib/profil-akcje.ts` | `aktualizujProfil()` wspólne dla obu paneli (`/ustawienia` i `/rodzic/ustawienia`; `/profil` to przekierowanie) |
| `lib/konto-akcje.ts` | `usunKonto()` wspólne dla obu paneli (Storage + `auth.admin.deleteUser`) |
| `lib/consents.ts` | `ensureConsentRecord()`; wersje re-eksportowane z `consents-version.ts` |
| `lib/consents-version.ts` | `TERMS_VERSION` / `PRIVACY_VERSION` — jedyne źródło wersji dokumentów, bez `server-only`, więc formularz rejestracji też z niego korzysta |
| `lib/retencja-zaproszen.ts` | granice retencji zaproszeń (30 dni po wygaśnięciu, 12 miesięcy po przyjęciu) — czysta logika, testowalna |
| `lib/retencja-zaproszen-serwer.ts` | `usunPrzeterminowaneZaproszenia()` — sprzątanie `druzyna_zaproszenia` klientem `service_role`, wołane z crona |
| `lib/druzyny.ts` | `getDruzyny()`, `getActiveDruzynaIdFast()`, `getActiveDruzynaId()`, `getActiveDruzyna()`, `isParentOnly()` |
| `lib/druzyny-role.ts` | `resolveDruzynaRola()` — właściciel = admin, fallback trener |
| `lib/druzyny-types.ts` | `Druzyna`, `DruzynaRola`, `DruzynaRolaCzlonka` |
| `lib/rodzic.ts` | `getRodzicPanel()`, `getDzieckoSzczegoly()`, `getRodzicKalendarz()` (wydarzenia + okresy wolne drużyn dzieci), `zakresMiesiaca()` |
| `lib/trener-kontakt.ts` | e-mail trenera dla rodzica (service role, best effort) |
| `lib/deklaracje-trener.ts` | `getWpisyFrekwencji()` — wpisy deklaracji i listy obecności dla pigułek kadry (z czasem zapisu), `getWpisyObecnosci()` (wiele wydarzeń, panel rodzica), `getWpisyObecnosciWydarzenia()`, `getDeklaracjeWydarzenia()` |
| `lib/rate-limit.ts` | `checkRateLimit()`, `enforceRateLimit()` (RPC, fail-open) |
| `lib/demo.ts` | konto demo, seed, `resetDemoDaily()` |

### 1.2 Logika czysta (bez I/O)

| Plik | Rola |
| --- | --- |
| `lib/dates.ts` | strefa `Europe/Warsaw`, `getDzisISO`, `isEventStartPassed`, formaty PL (w tym `formatDzienMiesiacPL` — „Wtorek, 8 grudnia” i `formatDzienGodzinaPL` — „12 grudnia, 18:00” do kart wydarzeń u rodzica, z opcjonalnym czasem trwania: „12 grudnia, 17:00–18:30”), siatka tygodnia, `oknoSiedmiuDni` — 7-dniowe okno wyśrodkowane na dniu (`[d − 3, …, d + 3]`) dla pulpitu desktopowego |
| `lib/schemas.ts` | wszystkie schematy Zod + `parseFormData` + `zodToFieldErrors` |
| `lib/errors.ts` | mapowanie błędów Supabase i parametrów URL na polskie komunikaty |
| `lib/action-result.ts` | typ `FormState`, `revalidateKalendarz()` |
| `lib/deklaracje.ts` | statusy `obecny`/`nieobecny`, powody, etykiety, `powodNieobecnosci()` (powód z formularza — **opcjonalny**, śmieci → `null`, bo jeden klik ma przełączać status), `etykietaPowoduNieobecnosci()` (powód do dopisku przy statusie na liście trenera: `Nieobecny · Choroba`; przy „obecny”, bez powodu i poza listą → `null`), `ostatniZapis` (kto zapisał ostatni — trener czy rodzic — i jaki status jest widoczny), `scalFrekwencje` (deklaracje + lista obecności per zawodnik), `maFrekwencje` |
| `lib/statusy-obecnosci.ts` | sprowadzenie 4 statusów bazy do 2 stanów UI |
| `lib/obecnosc-powrot.ts` | `powrotZObecnosci()` (parametr `?powrot=` → `{ href, etykieta }`, domyślnie kalendarz, wartości spoza listy ignorowane) i `linkObecnosci()` — jedno miejsce, które buduje adres listy obecności z zaznaczonym miejscem powrotu (pulpit / kalendarz / statystyki) |
| `lib/rodzic-czas.ts` | etykiety „trwa / dziś / jutro / za N dni” |
| `lib/przedzial-godzin.ts` | moduł bez zależności: `CZASY_TRWANIA_WYDARZENIA` (`[60, 75, 90]`) i `formatujPrzedzialGodzin(godzina, czasTrwaniaMin?)` — `17:00` bez czasu trwania, `17:00–18:30` z czasem trwania (półpauza bez spacji, koniec modulo 24 h, `HH:MM:SS` → `HH:MM`); używa go `lib/dates.ts` (`formatDzienGodzinaPL`) oraz ekrany rodzica |
| `lib/kalendarz-miesiac.ts` | siatka miesiąca, przesunięcie miesiąca, domyślny dzień, filtr drużyn w kalendarzu (`filtrujPoDruzynach`, `filtrujMapePoDruzynach`), `kropkiWydarzen()` — mapa wydarzeń sprowadzona do `{ id, kolor }` dla wspólnej siatki |
| `lib/kolizje-wydarzen.ts` | `znajdzKolizje()`, `komunikatKolizji()` (czysta) |
| `lib/kolizje-wydarzen-serwer.ts` | pobranie wydarzeń z bazy i wywołanie czystej funkcji |
| `lib/okresy-wolne.ts` | `okresDlaDnia()`, `czyZakresPoprawny()`, `opisZakresu()`, `grupujOkresy()` (wiersze „po jednym na drużynę” → jedna przerwa na liście, klucz = nazwa + zakres), `etykietaDruzyn()` („Wszystkie drużyny” / nazwy / `+N`) |
| `lib/zakres-dat.ts` | stan jednego kalendarza zakresu: `klikDnia()` (pierwszy klik = początek, drugi = koniec, trzeci zaczyna nowy, klik przed początkiem zamienia końce), `domknijZakres()`, `czyZakresGotowy()`, `czyWZakresie()`, `czyBrzegZakresu()`, `dniZakresu()` (liczone w UTC, więc zmiana czasu nie gubi dnia), `opisDni()` („1 dzień / 2 dni / 5 dni”). Czyste funkcje — komponent `ZakresDat` tylko rysuje |
| `lib/swieta.ts` | polskie święta, Wielkanoc algorytmem Meeusa, cache per rok |
| `lib/sezon-para.ts` | kolejność gospodarz/gość, wynik z naszej perspektywy |
| `lib/sezon-bilans.ts` | `bilansSezonu(wiersze, 'mecz' \| 'sparing')` (W–R–P, bramki zdobyte/stracone, pomija wiersze bez kompletu wyniku) i `bilansLaczny(wiersze)` — mecze + sparingi razem, dla dwuwierszowej karty bilansu nad listą `/sezon` (bez „Skuteczności”) |
| `lib/sezon-miesiace.ts` | kalendarz sezonu: `kluczMiesiaca()`, `biezacyMiesiac()` (czas warszawski), `nazwaMiesiaca()` („Grudzień 2026”), odmiana (`odmianaMeczow()` / `opisMeczow()`, `odmianaZaplanowanych()` / `opisZaplanowanych()`), `dostepneMiesiace()`, `domyslnyMiesiac()` (bieżący → najbliższy nadchodzący → najnowszy), `sasiedniMiesiac()`, `sortujMeczeWMiesiacu()` (nadchodzące rosnąco, minione malejąco) i `pogrupujMeczeWMiesiace()` (miesiące od najbliższego) |
| `lib/sezon-termin.ts` | `czasWarszawski()`, `terminWydarzenia()` i `wydarzenieZakonczone(data, godzina, teraz?)` — czy mecz już się zaczął, liczone w `Europe/Warsaw` (bez biblioteki dat, `Intl` w układzie `sv-SE`); rozróżnia kartę zaległą od zaplanowanej na `/sezon` |
| `lib/kalendarz-usuwanie.ts` | `filtrujUsuniete(wydarzenia, usuniete)` i typ `UsunieteWydarzenie` (`id` + opcjonalny `cyklId`) — natychmiastowe chowanie usuniętego wydarzenia albo całej serii z siatki, liczników i panelu dnia, zanim `router.refresh()` przyniesie świeże dane |
| `lib/import-parser.ts` | parser CSV/TSV/wklejania, normalizacja pozycji, `sanitizeForCsv` |
| `lib/powiadomienia-tresci.ts` | treści push: `trescNowejNieobecnosci` / `trescZgloszonejObecnosci`, `tagNieobecnosci` / `tagObecnosci`, `czyPowiadomicKadre`, `urlObecnosci`, `urlTestowegoPusha`; dla rodzica `trescOdwolania` / `tagOdwolania`, `trescPrzywrocenia`, `trescZmianyPlanu` / `tagZmianyPlanu`, `trescZmianySerii` / `tagZmianySerii`, `czyIstotnaZmianaPlanu`, `trescPrzypomnienia` / `tagPrzypomnienia` i `URL_PANELU_RODZICA` |
| `lib/platforma.ts` | `wykryjPlatforme()` (`desktop` / `android` / `ios`, też iPad udający Maca po `maxTouchPoints`), `czyPlatformaMobilna()`, `COOKIE_URZADZENIA` — jedno źródło dla `proxy.ts`, `lib/device.ts` i instalacji PWA; osobne warianty mobilne wybiera SSR |
| `lib/instalacja.ts` | dodawanie aplikacji na ekran główny: re-eksport `wykryjPlatforme()` z `lib/platforma.ts`, `przegladarkaWbudowana()` (WhatsApp/Instagram/FB), `krokiInstalacji()` per platforma, `trescWiadomosciDlaRodzica()` — jedno źródło napisów dla karty, `/instalacja` i wiadomości z zaproszenia |
| `lib/whatsapp.ts` | „wyślij rodzicowi na WhatsApp”: `normalizujNumer()` (9 cyfr → `48…`, `00…`, zero wiodące, odrzucanie śmieci), `formatujNumer()` do podglądu, `linkWhatsApp()` (`wa.me/<numer>?text=`, `encodeURIComponent`), `numerRodzica()` (pierwsze poprawne źródło) i `linkWhatsAppDlaRodzica()` — treść z `lib/instalacja.ts`, więc czat i schowek mają zawsze ten sam tekst, a `podpowiedzWhatsApp()` mówi pod przyciskiem, czy wiadomość przygotuje się w aplikacji na telefonie, czy skończy na ekranie logowania WhatsApp Web; `linkWhatsAppUdostepnij()` — `wa.me/?text=` **bez numeru** (udostępnianie planu tygodnia na grupę rodziców) |
| `lib/plan-tygodnia.ts` | plan tygodnia do wydruku, czysty (bez Supabase): `normalizujTydzien()` / `dniTygodnia()` / `etykietaTygodnia()` („8–14 grudnia 2025”, także przez granicę miesiąca i roku), `linkPlanuTygodnia()`, `stylTypuPlanu()` + `legendaPlanu()` (kropka, plakietka i emoji do WhatsAppa per typ zajęć), `tytulWydarzeniaPlanu()` (bez placeholderów), `tekstPlanuWhatsApp()` — gotowa wiadomość z kropkami typów, uwagami i linkiem do panelu rodzica; stałe `LINK_PLANU_RODZICA` i `KOD_QR_PLANU` |
| `lib/plan-tygodnia-serwer.ts` | dane planu tygodnia dla obu ról: `pobierzPlanTygodniaTrenera()` (drużyny kadry, filtr `?druzyna=` walidowany po własnych drużynach) i `pobierzPlanTygodniaRodzica()` (wyłącznie drużyny z `getDzieciRodzica()`, RLS `players_select_parent`), wspólny zestaw kolumn i mapa `druzyna_id → nazwa` — arkusze trenera i rodzica nie mogą się rozjechać |
| `lib/zaproszenia-mail.ts` | treść maila z zaproszeniem: `tematMailaZaproszenia()` (nazwisko zawodnika w temacie), `mailZaproszenia()` — wersja tekstowa z `trescWiadomosciDlaRodzica()` (własny `wstep` z nazwą drużyny) i HTML z przyciskiem oraz escapingiem danych z bazy |
| `lib/email.ts` | `server-only` klient Resend (REST, bez dodatkowej zależności): `emailSkonfigurowany()`, `wyslijEmail()`, `wyslijZaproszenieMailowe()`; brak `RESEND_API_KEY` = pominięcie z logiem, błąd API = Sentry i `false`, nigdy wyjątek |
| `lib/dashboard-prezentacja.ts` | kolory drużyn, odmiana liczby wydarzeń (`formatLiczbeWydarzen`, `odmienPoLiczbie`), `formatTypWydarzenia` („Mecz”), „nadchodzące”, frekwencja, dni listy mobilnej od dzisiaj (`dniOdDzisiaj`) i 3-dniowa siatka (`wybierzDniMobile`) |
| `lib/inicjaly.ts` | `inicjalyZawodnika(imie, nazwisko)` — „Jan Nowak” → „JN” na awatar, gdy zawodnik nie ma numeru na koszulce (karta u trenera, panel i karta dziecka u rodzica, listy obecności, statystyki); podnosi litery do wielkich i trymuje spacje z formularza |
| `lib/profil.ts` | `daneProfilu(metadata)` — imię i nazwisko do pokazania na ekranach konta: najpierw `imie`/`nazwisko` z formularza profilu, a przy starszych kontach z podziału `full_name` (rejestracja) i `name` (Google); `rozbijPelneImie()` używa też formularz rejestracji, żeby od razu zapisać oba warianty. Bez `server-only` |
| `lib/dashboard-types.ts` | typy pulpitu |
| `lib/statystyki-types.ts` | typy statystyk |
| `lib/raport-udostepnij.ts` | tekstowe podsumowanie raportu do „Udostępnij podsumowanie” (WhatsApp/SMS): `zbudujPodsumowanieRaportu()` — widok trenera (1 drużyna) i kierownika (cały klub): nagłówek `nazwa — tytuł`, linia `Okres: … · typ zajęć`, cztery wskaźniki z odmianą liczebników, TOP 3 tylko gdy jest kogo wyróżnić, stopka `Wygenerowano w talentapp.pl`, `—` zamiast `NaN%` przy zerze zajęć; `zbudujPodsumowanieTabeli()` — krótszy wariant dla `/klub/raport-druk` (zawodnicy / zajęcia) |
| `lib/use-mounted.ts` | hook `useMounted()` dla portali/SSR |
| `lib/device.ts` | `getDevice()` z cookie `device` (`desktop` / `android` / `ios`; fallback User-Agent i stare cookie `mobile`) |

### 1.3 Powiadomienia

| Plik | Rola |
| --- | --- |
| `lib/push.ts` | `wyslijPush()`, `pushSkonfigurowany()`, VAPID, TTL 12 h, czyszczenie martwych subskrypcji, Sentry |
| `lib/powiadomienia-akcje.ts` | akcje klienta: zapis/usunięcie subskrypcji, test; blokada demo |
| `lib/powiadomienia-tresci.ts` | treść do kadry (nieobecność **i** obecność), tag, licznik zgłoszeń, okno deduplikacji 2 min — tylko dla potwierdzeń obecności; do rodzica (od 2026-12-25): odwołanie, przywrócenie, zmiana planu i serii, przypomnienie |
| `lib/powiadomienia-wysylka.ts` | `powiadomKadreOZgloszeniu()` — kto dostaje push, `policzDeklaracje()`, best effort; `rodziceDruzyny(druzynaId, wykluczUserId?)` — odbiorcy rodzica (opiekunowie zawodników drużyny, deduplikacja `Set`, bez wykonawcy akcji); wołane z `odwolajWydarzenie` / `przywrocWydarzenie`, `aktualizujTrening` i `lib/przypomnienia.ts` |
| `lib/przypomnienia.ts` | `wyslijPrzypomnienia()` (cron `/api/cron/przypomnienia`) — jutrzejsze wydarzenia bez `przypomnienie_wyslane_at`, pomija `odwolany`; `odbiorcyPrzypomnienia()` zawęża listę z `rodziceDruzyny()` do rodziców bez kompletu deklaracji; `jutrzejszaDataWarszawa()`, `czyDoPrzypomnienia()`, `grupujDzieci()` (czyste) |
| `lib/konta-rodzicow.ts` | `etykietaKontRodzicow()`, `procentKontRodzicow()`, `czyPokazywacKafel()` (czyste) — kafel „Konta rodziców” w `/kadra`; liczy zawodników z podpiętym rodzicem, **nie** subskrypcje push (pytanie kafla brzmi „kto może zadeklarować obecność”, a subskrypcja jest zgodą na urządzenie, nie warunkiem deklaracji) |
| `lib/kadra-sortowanie.ts` | komparatory listy kadry: `porownajFrekwencje()` (domyślny, malejąco, remisy po nazwisku i imieniu), `porownajRocznik()`, `porownajAlpha()`, `sortujKadre()` — wspólne dla SSR `/kadra` i pigułek w `KadraToolbar` |

Zasady push:

- zgoda jest **na urządzenie** (`endpoint` unikalny globalnie),
- kadra = właściciel + członkowie `trener`/`admin`,
- push o deklaracjach leci przy każdej zmianie: obecność i nieobecność,
- nieobecność ma tag per zawodnik i dzień, obecność — **na wydarzenie**
  (kolejne potwierdzenia zastępują jeden alert i niosą aktualny licznik),
- zgłaszający nie dostaje własnego powiadomienia,
- 404/410 = subskrypcja usuwana bez Sentry (to normalne życie),
- brak kluczy VAPID = `console.info` i `return 0`, nigdy wyjątek,
- na iPhone push działa **tylko** po dodaniu ikony na ekran główny, dlatego
  cała droga instalacji ma jeden adres (`/instalacja`) i jedno źródło napisów
  (`lib/instalacja.ts`); karta `PWAInstallPrompt` u rodzica pojawia się już
  przy pierwszym wejściu, a trener widzi w `/kadra` kafel „Konta rodziców”
  (`lib/konta-rodzicow.ts`), który podpowiada zaproszenie rodzica z karty
  zawodnika. Kafel liczy zawodników z podpiętym rodzicem, nie subskrypcje push:
  subskrypcję ma też rodzic (od 2026-12-25), więc licznik „kto ma push” nie
  mówiłby nic o tym, kto może zadeklarować obecność.

Push do rodzica (Sprint B: 2026-12-25 przełącznik, 2026-12-31 wysyłka):

- odbiorcy: `rodziceDruzyny(druzynaId, wykluczUserId?)` — opiekunowie
  zawodników drużyny, deduplikacja `Set`, bez wykonawcy akcji; konto demo nie
  ma subskrypcji (przełącznik zablokowany), więc nie ma czego wysyłać,
- odwołane i przywrócone zajęcia: jeden tag `tagOdwolania(treningId)` — alert
  o przywróceniu zastępuje alert o odwołaniu,
- zmiana planu: tylko gdy `czyIstotnaZmianaPlanu()` (data, godzina albo
  miejsce); literówka w nocie, zmiana przeciwnika czy typu wydarzenia nie
  wysyła nic,
- seria (`scope === 'all'`) dostaje **jeden** zbiorczy alert z tagiem
  `tagZmianySerii(cyklId)` — dwumiesięczny cykl nie zamienia jednego kliknięcia
  trenera w kilkanaście wpisów,
- przypomnienia: cron `/api/cron/przypomnienia` (`vercel.json`) bierze tylko
  jutrzejsze wydarzenia nieodwołane i bez `przypomnienie_wyslane_at`
  (idempotencja), a `odbiorcyPrzypomnienia()` zawęża listę do rodziców bez
  kompletu deklaracji na swoje dzieci.

### 1.4 Ile kodu w `lib/`

Największe moduły: `lib/rodzic.ts` (~765 linii), `lib/powiadomienia-tresci.ts`
(~409), `lib/dashboard-prezentacja.ts` (~324), `lib/przypomnienia.ts` (~256),
`lib/powiadomienia-wysylka.ts` (~244), `lib/import-parser.ts` (~179).
Reszta to krótkie, jednozadaniowe pliki. Nowy moduł warto trzymać < 300 linii
i wydzielać czyste funkcje, jeśli ma rosnąć.

## 2. Komponenty współdzielone (`components/`)

| Komponent | Typ | Rola |
| --- | --- | --- |
| `AppBackground` | klient | tło aplikacji (gradienty/plamy koloru) |
| `HorizontalScrollGuard` | klient | reset poziomego przesunięcia dokumentu (`scrollX` / `scrollLeft`) na `scroll`, `resize`, `pageshow` i `visibilitychange`; montowany w `app/layout.tsx`. Siatki i kalendarz potrafiły zostawić na iOS trwałe przesunięcie w bok („pływanie strony”), bo `<body>` z `overflow-x: hidden` stawało się drugim kontenerem przewijania — teraz `html, body` mają `overflow-x: clip`, a ten strażnik domyka przypadki, w których przesunięcie i tak powstanie |
| `AppToaster` | klient | `<Toaster />` sonnera z motywem jasny/ciemny |
| `ToastListener` | klient | czyta `?toast=`, dla wydarzeń też `?typ=` (komunikat mówi „Mecz dodany”, a nie zawsze „Trening dodany”), oraz `?imported/?skipped` z URL |
| `ThemeProvider` | klient | `next-themes`, `attribute="class"`, `storageKey="talent-theme"` |
| `ThemeToggle` | klient | wybór Systemowy / Jasny / Ciemny (tylko Ustawienia); podpisy kafelków mówią „kiedy wygodniej” („Czytelniejszy w słońcu”, „Wygodniejszy wieczorem”), a nie „który jest domyślny” |
| `BottomNav` | klient | sidebar trenera (≥ `md`) + pływająca kapsuła mobilna (glassmorphism: `bg-surface-1/85`, `backdrop-blur-md`, `rounded-full`, marginesy `inset-x-4`, `bottom-[max(8px,var(--safe-bottom))]`) z 5 pozycjami; aktywna zakładka ma wewnętrzną pigułkę `bg-ok/15 text-ok`, nieaktywne `text-fg-muted` (`aria-current`). Wariant mobilny wybiera `platforma` z cookie `device`: `components/nawigacja/MobilnaNawigacjaAndroid.tsx` albo `MobilnaNawigacjaIos.tsx` (osobne pliki do poprawek per platforma), a wspólne pozycje i hook optymistycznego podświetlenia leżą w `components/nawigacja/`. Podświetlenie liczy `lib/nawigacja.ts`, który mapuje `/zawodnicy/...` (karta, dodawanie, import) na pozycję Kadra — bez tego karta zawodnika gasiła cały pasek |
| `OkresyWolneDrawer` | klient | panel zarządzania okresami wolnymi otwierany z paska miesiąca (`OkresyWolnePanel`); portal do `document.body`, `z-[100]`, arkusz od dołu na telefonie / okno od `sm`, `useModalBack` + `useModalA11y` |
| `WordmarkTalent` | RSC | wordmark `talent.` jako SVG w HTML — gruby Inter 900 wypalony w `d`-path (generator `scripts/generate-wordmark.mjs`), litery z `var(--color-fg)`, kropka z `var(--color-ok)`; bez pliku do pobrania i bez zależności od fontu (tylko `/start`) |
| `RodzicBottomNav` | klient | dolna nawigacja rodzica (3 pozycje, min. 54 px) — ten sam pływający, zaokrąglony pasek z cieniem i rozmyciem co `BottomNav` trenera, aktywna pozycja z własnym tłem i `aria-current`; E2E (`tests/14-rodzic-ustawienia.spec.ts`) łapie pasek po `aria-label`, nie po klasach |
| `TopBar` | klient | przełącznik drużyny (portal), skrót „Zarządzaj drużynami”; gdy trener nie ma jeszcze żadnej drużyny, lista mówi „Nie masz jeszcze drużyn”, a przycisk prowadzi prosto do `/druzyny/nowa` jako „Dodaj drużynę” |
| `PageHeader` | RSC | tytuł ekranu, ikona, logo drużyny, slot akcji |
| `PageHeaderLogo` | RSC | logo/awatar w nagłówku (herb albo sygnet `t.`, full-bleed w czystym zaokrąglonym kontenerze) |
| `LogoDruzyny` | RSC/klient | wspólny herb drużyny (`logo_url`) albo sygnet `t.` — `object-cover` w `overflow-hidden`, bez ramki, tła i paddingu; używany w nagłówkach (`PageHeader`), kartach drużyn, uploadzie i zaproszeniu — w przełączniku drużyny (`TopBar`) drużynę znaczy kropka `getKolorDruzyny` |
| `SygnetTalent` | RSC | sygnet `t.` (ten sam wektor co ikona PWA, `lib/sygnet-talent.ts`) rysowany w HTML na `/start`; kolory z tokenów, `aria-hidden` (etykietę niesie `WordmarkTalent`) |
| `BackButton` | klient | powrót (`router.back()` z fallbackiem) |
| `FormField` | RSC | etykieta + błąd + pole |
| `AuthField` | klient | pole formularzy auth (ikona, błąd, autocomplete) |
| `Select` | klient | stylowany `<select>` |
| `SubmitButton` | klient | przycisk z `useFormStatus` |
| `ConfirmDialog` | klient | modal potwierdzenia akcji destrukcyjnej |
| `WylogujButton` | klient | wylogowanie z potwierdzeniem (pełny przycisk; używany w Ustawieniach obu paneli) |
| `ProfilForm` | klient | edycja imienia/nazwiska (obie wersje: trener i rodzic); e-mail to wiersz informacyjny, rola to plakietka (żadne nie udaje pola), „Zapisz profil” na pełną szerokość |
| `ClubLogoUpload` | klient | upload logo (2 MB, PNG/JPG/WEBP) |
| `DeleteAccountButton` | klient | usunięcie konta z potwierdzeniem |
| `DatePicker`, `TimePicker` | klient | pola daty/godziny w formularzach wydarzeń; trigger i dni mają `touch-manipulation`, więc iOS nie czeka 300 ms na „double tap” |
| `CzasTrwaniaPicker` | klient | czas trwania wydarzenia (`treningi.czas_trwania_min`) w formularzach dodawania i edycji: jeden wiersz czterech przycisków `Brak` / `60 min` / `75 min` / `90 min` (`grid grid-cols-4 gap-1.5`, `min-h-[44px]`, `aria-pressed`, `whitespace-nowrap`, `tabular-nums`); wartość leci w ukrytym polu `czas_trwania_min` (`''` = `null`) |
| `UdostepnijPodsumowanie` | klient | „Udostępnij podsumowanie” w pasku akcji `/statystyki/druk` i `/klub/raport-druk`: `navigator.share({ title, text })`, anulowanie systemowego okna (`AbortError`) kończy się cicho, brak `share` lub inny błąd → `navigator.clipboard.writeText` i toast „Skopiowano podsumowanie”; etykieta bez zmian (żeby pasek nie „skakał”), na 2,5 s zmienia się tylko ikona |
| `PlanTygodniaDokument` | RSC | **jeden** arkusz A4 planu tygodnia dla trenera (`/kalendarz/eksport`) i rodzica (`/rodzic/kalendarz/eksport`): nagłówek z herbem klubu 54×54 (tylko gdy jest) i napisem `talent.` po prawej, legenda kolorów typów, 7 kart dni, w każdym wydarzeniu kolumna `Notatki` i — tylko przy `tryb="trener"` — `Notatki trenera` (puste linie), stopka z prawdziwym kodem QR (`/qr-rodzic-kalendarz.svg` → `https://www.talentapp.pl/rodzic/kalendarz`). W druku `print:` zdejmuje kolorowe plamy (czerń/szarość), a `.druk-arkusz` podmienia tokeny na jasną paletę |
| `DrukujPlanPrzycisk` | klient | „Drukuj / Zapisz PDF” (`window.print()`) na obu ekranach planu tygodnia — ten sam przycisk dla trenera i rodzica |
| `UdostepnijPlanWhatsApp` | klient | „Udostępnij na WhatsApp” w eksporcie trenera: `navigator.share({ title, text })` z gotową wiadomością na grupę (`tekstPlanuWhatsApp()`), `AbortError` cicho, brak `share`/błąd → schowek + toast; obok zawsze link `wa.me/?text=` (`linkWhatsAppUdostepnij()`) jako droga awaryjna. Świadomie bez `share({ files })` — przeglądarka nie wygeneruje PDF-a bez zewnętrznej biblioteki, a `wa.me` nie przenosi załączników |
| `ZakresDat` | klient | **jeden** kalendarz do wyboru zakresu od–do (np. okres wolny): pole na pełną szerokość pokazuje `od → do` i liczbę dni, kalendarz otwiera się jako arkusz od dołu ekranu (portal, `role="dialog"`, na `sm+` wyśrodkowany), zakres podświetla się na żywo i arkusz zamyka się sam po domknięciu. Zastąpił dwa `DatePicker`y, które na telefonie wyskakiwały jeden nad drugim i pozwalały ustawić koniec przed początkiem |
| `EventCard` | klient | karta wydarzenia (typ, godzina, rywal) — bez liczników frekwencji |
| `SiatkaMiesiaca` | klient | siatka miesiąca **obu paneli**: numer dnia, kropki wydarzeń w kolorach drużyn, bursztynowe okresy wolne, czerwone numery świąt; bez `onWybierz` rysuje kratki tylko do odczytu (rodzic), z nim przyciski z `aria-pressed` (trener). Dostaje `MapaWydarzen<{ id, kolor }>` z `kropkiWydarzen()` (`lib/kalendarz-miesiac.ts`), więc przez granicę serwer → klient nie przechodzi żadna funkcja |
| `StatystykiMiesiaca` | RSC | pasek „N wydarzeń │ N treningów N meczów …” nad siatką (obie panele); prop to `readonly { typ: string }[]`, więc trener i rodzic podają własne typy wydarzeń |
| `PlakietkaDruzyny` | RSC | plakietka „tylko aktywna drużyna: <nazwa>” w nagłówku `/statystyki` i `/sezon` — mówi, że liczby dotyczą jednej drużyny (ta sama stylistyka co „wszystkie drużyny” na pulpicie i w kalendarzu) |
| `ModalDnia` | klient | modal z wydarzeniami dnia (pulpit) |
| `NewEventFAB`, `NewPlayerFAB`, `NewTeamFAB` | klient | pływające przyciski „dodaj” |
| `DeleteEventButtonLazy` | klient | leniwe usuwanie wydarzenia (pojedyncze/seria) |
| `dashboard/PigulkaFrekwencji` | RSC | pigułka „9 │ 2 │ 5” (same liczby w trzech kolorach) — deklaracje rodziców + wpisy trenera scalone per zawodnik, dostępna (`role="img"` + `title` segmentów) |
| `dashboard/ObecnoscDoSprawdzenia` | RSC | plakietka zajęć po starcie bez wpisów |
| `NotatkaWydarzenia` | RSC | „Informacja od trenera: …” z `treningi.notatki` — widoczna dla rodzica na `/rodzic`, karcie dziecka i w kalendarzu; pusta notatka = brak bloku |
| `dashboard/IkonaTypu` | RSC | ikona typu wydarzenia |
| `MiesiacDropdown`, `OkresDropdown` | klient | wybór miesiąca / preset okresu w statystykach |
| `PushToggle` | klient | status i włącz/wyłącz push, test, obsługa iOS (komunikat + link do `/instalacja`) i stanu „zablokowane”; **treść karty, nie karta** — nie ma własnej ramki, ikony ani nagłówka (dostaje je od karty „Powiadomienia” w Ustawieniach trenera i rodzica), żeby ten sam tytuł i opis nie pojawiały się dwa razy |
| `PWAInstallPrompt` | klient | zachęta do instalacji PWA (wariant trener/rodzic; rodzica wita już przy 1. wejściu), natywny prompt na Androidzie, kroki iOS, link do `/instalacja`, „Nie teraz” na 30 dni |
| `ServiceWorkerRegister` | klient | rejestracja SW + toast o nowej wersji |
| `WebVitalsReporter` | klient | metryki „poor” → Sentry (SDK importowany dynamicznie) |
| `AutoOdswiez` | klient | odświeżanie ekranu obecności: automat co `INTERWAL_ODSWIEZANIA_MS` (20 s) **plus** przycisk „Odśwież” (`wariant="pelny"`) albo sama ikona (`wariant="kompaktowy"`). `router.refresh()` wymienia dane RSC, więc lista i statusy zostają na miejscu; w ukrytej karcie automat stoi i nadrabia po `visibilitychange`/`focus`/`online`. Ten sam interwał zasila podpis „Lista odświeża się sama co 20 s”, więc tekst nie rozjeżdża się z pracą automatu (trener: lista obecności, rodzic: `/rodzic` i `/rodzic/dziecko/[id]`) |
| `forgot-password-form`, `update-password-form` | klient | formularze Supabase Auth |

Konwencje komponentów:

- domyślnie Server Component; `'use client'` tylko gdy potrzebny stan/efekt/portal,
- propsy w języku domeny (`zawodnikId`, `moznaZglosic`), bez `any`,
- teksty po polsku, daty przez `lib/dates.ts`, kolory przez tokeny,
- komponent, który „tylko wygląda”, nie woła Supabase — dane dostaje z `page.tsx`.

## 3. Konwencje kodu

### 3.1 Język i nazewnictwo

| Element | Konwencja | Przykład |
| --- | --- | --- |
| Pliki tras Next | `page.tsx`, `layout.tsx`, `actions.ts`, `route.ts` | `app/(app)/kalendarz/page.tsx` |
| Pliki `lib/` | kebab-case, rzeczownik domenowy | `kolizje-wydarzen.ts`, `rodzic-czas.ts` |
| Funkcje i zmienne | polskie nazwy domenowe, `camelCase` | `czyPowiadomicKadre`, `znajdzKolizje` |
| Typy | `PascalCase`, polskie | `WydarzenieKalendarza`, `DeklaracjaDoPowiadomienia` |
| Stałe | `UPPER_SNAKE_CASE` | `OKNO_DEDUPLIKACJI_MS`, `TTL_SEKUNDY` |
| Tabele/kolumny | `snake_case`, polskie nazwy bez ogonków | `deklaracje_obecnosci`, `do_dnia` |
| Komentarze | po polsku, „dlaczego”, nie „co” | `// TTL 12 h, bo zgłoszenie wpada wieczorem` |

### 3.2 Granice serwer/klient

- `import 'server-only'` w każdym module dotykającym `service_role` lub cookies.
- Moduł bez I/O (np. `deklaracje.ts`, `sezon-para.ts`) **nie może** importować
  `lib/supabase/*` — inaczej testy jednostkowe i bundle klienta się wysypią.
- Klient Supabase tworzymy **w funkcji**, nie na poziomie modułu (cookies są
  per request).
- `cache()` dla funkcji czytających dane, które w jednym renderze mogą być
  wołane kilka razy.

### 3.3 Daty i czas

- Strefa: `Europe/Warsaw` (`TIMEZONE` w `lib/dates.ts`); serwer Vercela chodzi
  w UTC, więc „dziś” liczymy formatterem, nie `new Date().getDate()`.
- `treningi.data` to `date` (string `YYYY-MM-DD`), `godzina` to **tekst**
  `HH:MM`; porównania robimy na stringach ISO (leksykograficznie = chronologicznie).
- Porównując godziny z bazy, normalizuj `HH:MM:SS` → `HH:MM`
  (`godzinaBezSekund`).
- Zakresy dat są **włączne** (`od <= data <= do`), co jawnie opisujemy w testach.

### 3.4 Styl i dostępność

- Tylko tokeny motywu (`bg-surface-1`, `text-fg-muted`, `border-line`,
  `text-ok`/`danger`/`warn`/`info`), zero `text-white`/`bg-[#…]`.
- Klasy pomocnicze: `animate-fadeIn`, `shadow-black/60`, gradienty akcentowe.
- Każdy przycisk ikonowy ma `aria-label`; cele dotyku na telefonie ≥ 44–56 px.
- **Przełączniki dwustanowe (✓/✗, „Obecny/Nieobecny”) są neutralne na obu
  szerokościach**: jedna baza (`bg-overlay-1` + `border-line` + **szara ikona
  `text-fg-muted`**), a wybór widać po kolorze ikony, obramowania i tle 20 %
  (`bg-green-500/20`). Bez gradientu, cienia i `scale` — taki kafelek wyglądał
  jak osobna, „ciężka” kontrolka obok neutralnego sąsiada i na desktopie
  dochodziło do tego szare tło na hover. Kolor **tylko** na wybranym przycisku:
  gdy niewybrane dostawały `text-ok`/`text-danger`, 15 wierszy listy świeciło
  zielenią i czerwienią i „neutralny” był wyłącznie kształt. Kolorowy zostaje
  sam **podpis statusu** pod imieniem (`Obecny`/`Nieobecny`) — to informacja,
  nie kontrolka. Podpis niesie też powód zgłoszenia rodzica
  (`Nieobecny · Choroba`) — dokleja go `etykietaPowoduNieobecnosci`, więc
  powód jest tylko przy nieobecności i nigdy nie renderuje „Inne” zamiast
  braku powodu.
  Wzorzec: `ZawodnikRow` (`/kalendarz/[id]/obecnosc`) i `ObecnoscSzybka`
  (pulpit rodzica), strażnik: `lib/obecnosc-ekran.test.ts`.
  `ObecnoscSzybka` podświetla status **widoczny** (`widoczny?.status ??
  status`, czyli ostatni zapis), a nie samo zgłoszenie rodzica — trener
  poprawia listę tapnięciem, więc rodzic musi zobaczyć jego decyzję; własna
  deklaracja zostaje w dopisku „Twoje zgłoszenie: …”. Powody i „Wyczyść”
  dotyczą wyłącznie deklaracji rodzica **i tylko widocznej nieobecności**
  (`widocznaNieobecnosc = zgloszonaNieobecnosc && biezacy === 'nieobecny'`):
  gdy trener poprawi zgłoszenie na „obecny”, panel znika razem z powodem —
  ten sam `etykietaPowoduNieobecnosci`, który daje `null` dla „obecny”.
- Plakietki liczbowe mają `role="img"` + pełne zdanie w `aria-label`.
- Formularze: `label` powiązany z polem, błąd pod polem, `aria-invalid`.

### 3.5 Nowy ekran — checklista

1. Wybierz grupę tras: `(app)` dla kadry, `(rodzic)` dla opiekuna, `auth` dla gościa.
   (Nowe moduły z 2027-01: `lib/obiekty.ts` — czysta logika obiektów sportowych,
   `lib/obiekty-dane.ts` — odczyt/zapis (jedno miejsce rzutowania klienta, bo
   `public.obiekty` i `treningi.obiekt_id` są w typach dopiero po `npm run types:db`),
   `lib/obiekty-akcje.ts` — Server Actions kierownika (`requireTeamRole(['admin'])`
   w pętli po każdej drużynie z `druzyna_ids` + `enforceRateLimit` 30/h),
   `app/(app)/klub/ObiektyKlubu.tsx` — zakładka „Obiekty” modułu Klub
   (filtr drużyny, masowe dodawanie, edycja/usuwanie),
   `components/PoleMiejsca.tsx` — combobox „Miejsce”,
   `components/RodzicNawigacjaGorna.tsx` — pigułka nawigacji z aktywną zakładką,
   `components/SiatkaRodzica.tsx` — kalendarz rodzica w układzie „Opcji C”.)
2. `page.tsx` jako Server Component; dane pobierz przez `lib/` lub klienta z cookies.
3. Jeśli brak aktywnej drużyny → `redirect('/druzyny/nowa')`.
4. Interakcję wydziel do komponentu `'use client'` w tym samym katalogu.
5. Akcje zapisu w `actions.ts` obok trasy (walidacja, limit, revalidate, redirect).
   Plik z `'use server'` eksportuje **wyłącznie funkcje `async`** (plus `export type` /
   `export interface`) — stałe, obiekty, tablice i schematy idź do `lib/`
   (np. presety „1-klik na boisku” → `lib/presety-informacji.ts`); inaczej build
   produkcyjny pada na trasie, która ten plik importuje, błędem
   `invalid-use-server-value`. Pilnuje tego `lib/use-server-exports.test.ts`.
6. Dodaj `loading.tsx`, jeśli ekran może się wlec (wzorce są w `(app)/*`).
7. Sprawdź oba motywy i szerokość 360 px.
8. Dopisz trasę do [04](04-trasy-i-funkcje.md), a akcję do [05](05-api-akcje-i-przeplywy.md).
