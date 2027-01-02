# 04 — Trasy i funkcje

Mapa wszystkich tras w `app/`. Dostęp domyślnie wymaga zalogowania — wyjątki
wymienia kolumna „Dostęp”. Egzekwowanie ról opisuje [01 §7](01-architektura.md).

## 1. Trasy publiczne i uwierzytelnianie

| Trasa | Plik | Dostęp | Co robi |
| --- | --- | --- | --- |
| `/` | rewrite → `public/talent-landing-v10-intro.html` | publiczny | statyczny landing (SEO, `og:image`, cache CDN); zielona kropka wordmarku `talent.` w Hero jest dyskretnym linkiem `<a href="/auth/login" aria-label="Logowanie">` (bez podkreślenia, `cursor:default`, `pointer-events:auto` nad canvasem tła) |
| `/start` | `app/start/page.tsx` | publiczny | fallback splashu PWA (`force-static`) → `/dashboard` inline skryptem (bez hydratacji); manifest startuje z `/dashboard` |
| `/prywatnosc` | `app/prywatnosc/page.tsx` | publiczny | polityka prywatności |
| `/regulamin` | `app/regulamin/page.tsx` | publiczny | regulamin usługi |
| `/demo` | `app/demo/page.tsx` | publiczny | wejście na wspólne konto demo (magic link po stronie serwera) |
| `/zaproszenia/[token]` | `app/zaproszenia/[token]/page.tsx` | publiczny (przyjęcie wymaga logowania) | podgląd zaproszenia, akceptacja, logowanie/rejestracja z `?next=`; baner „otwórz w Chrome/Safari" w przeglądarce wbudowanej, jasny komunikat przy niezgodnym adresie z przelogowaniem |
| `/instalacja` | `app/instalacja/page.tsx` | publiczny | instrukcja dodania ikony na ekran główny: platforma z `userAgent`, natywny prompt na Androidzie, ostrzeżenie o przeglądarce wbudowanej w WhatsAppa |
| `/auth/login` | `app/auth/login/page.tsx` | publiczny | logowanie e-mail/hasło + Google |
| `/auth/sign-up` | `app/auth/sign-up/page.tsx` | publiczny | rejestracja z akceptacją regulaminu i polityki |
| `/auth/sign-up-success` | `app/auth/sign-up-success/page.tsx` | publiczny | informacja o wysłanym potwierdzeniu e-mail |
| `/auth/forgot-password` | `app/auth/forgot-password/page.tsx` | publiczny | wysyłka linku resetującego |
| `/auth/update-password` | `app/auth/update-password/page.tsx` | publiczny (z tokenem) | ustawienie nowego hasła |
| `/auth/error` | `app/auth/error/page.tsx` | publiczny | tłumaczenie błędu weryfikacji z `?error=` |
| `/auth/callback` | `app/auth/callback/route.ts` | publiczny | PKCE: `code` → sesja, zapis zgody, redirect na `next` |
| `/auth/confirm` | `app/auth/confirm/page.tsx` | publiczny | ekran „Potwierdź konto" — link z maila **nie zużywa** tokenu przy GET |
| `/auth/confirm/verify` | `app/auth/confirm/verify/route.ts` | publiczny | `POST`: `token_hash` + `type` albo `code` → sesja → redirect 303 |

## 2. Panel trenera `(app)`

Wszystkie trasy poniżej wymagają zalogowania i tego, żeby użytkownik nie był
„wyłącznie rodzicem”. Layout zapewnia sidebar (desktop) i dolną nawigację
(mobile): Pulpit, Kadra, Kalendarz, Statystyki oraz przycisk „Więcej”
z arkuszem (Sezon, Drużyny, Ustawienia, a dla kierownika także Klub).

Manifest PWA wskazuje jako `start_url` właśnie `/dashboard`. Bez sesji proxy
przekierowuje go na `/auth/login`, a konto z rolą wyłącznie `rodzic` layout
`(app)` kieruje na `/rodzic`. `/start` zostaje publicznym fallbackiem splashu.

### 2.1 `/dashboard` — pulpit

- Dwa widoki, dwa zakresy. **Desktop**: 7-dniowe okno **wyśrodkowane na
  dniu** (`oknoSiedmiuDni` w `lib/dates.ts`) — domyślnie `[dziś − 3, dziś + 3]`,
  więc kafelek „DZIŚ” stoi zawsze czwarty od lewej. Parametr `?w=YYYY-MM-DD`
  przesuwa **środek** okna o tydzień (strzałki ‹ › `aria-label="Poprzednie /
  Następne 7 dni"`), a gdy oglądane okno nie jest bieżące, nagłówek siatki
  pokazuje link „Wróć do dziś” (`/dashboard`). Minione dni są przygaszone
  (`opacity-75`), dzisiejszy kafelek ma zieloną ramkę, pierścień i etykietę
  „DZIŚ” (`aria-current="date"`). Nagłówek pokazuje realny zakres okna
  („10 grudnia – 16 grudnia”). **Mobile** ogląda tydzień kalendarzowy
  poniedziałek–niedziela (bez zmian).
- Dane: **jedno** wywołanie RPC `get_treningi_z_frekwencja` na całe żądanie —
  okna Pulpitu (widok: desktop 7 dni, mobile pon–niedz; „Nadchodzące” 120 dni od
  dnia po widoku, max 5; „do sprawdzenia” 30 dni wstecz do końca miesiąca;
  frekwencja miesiąca aktywnej drużyny) są wycinkami jednego zakresu dat
  (`scalonyZakres`), a podział wyniku robi `podzielTreningi`
  (`lib/pulpit-zapytania.ts`, testy w `lib/pulpit-zapytania.test.ts`). Wcześniej
  były to cztery osobne wywołania RPC. Plus `getWpisyFrekwencji` (deklaracje
  rodziców + lista obecności) dla pigułek.
- Kafle: podsumowanie dnia, siatka okna, karta „DZISIAJ” (Opcja B), frekwencja
  miesiąca (tylko odbyte treningi — odwołane, `odwolany === true`, są pomijane
  już w `podzielTreningi`, a przyszłe w pętli licznika), „do sprawdzenia” (zajęcia po starcie bez
  wpisów), „Nadchodzące” (startują od **jutra** — dzisiejsze wydarzenia są już
  w karcie „DZISIAJ”, więc nic się nie dubluje).
- Karta „DZISIAJ” renderuje się tylko w dzień z ≥1 wydarzeniem (wolny dzień nie
  zajmuje miejsca): pasek nagłówka na gradiencie `ok → ok-strong` z etykietą
  „Dzisiaj”, datą i pigułką odmienionej liczby wydarzeń
  (`formatLiczbeWydarzen`), wnętrze na `bg-surface-1` z separatorem
  `divide-line`. Wiersz: pasek koloru drużyny (nazwa tylko przy >1 drużynie),
  godzina `tabular-nums`, typ + rywal (`truncate`), miejsce,
  `PigulkaFrekwencji` i bezpośredni link „Obecność” do
  `/kalendarz/[id]/obecnosc?powrot=pulpit` (`linkObecnosci`).
- Karta powitania jest kompaktowa (od `lg` data i pigułki w jednym rzędzie):
  data (`formatDzienMiesiacPL` → „Wtorek, 8 grudnia”), plakietka aktywnej
  drużyny, licznik dzisiejszych wydarzeń i wielkość kadry (link do `/kadra`).
  Procentu frekwencji tam nie ma — powtarzał kafelek w prawej kolumnie.
  Kafelki siatki mają `min-h-[104px]`, żeby „Nadchodzące” mieściły się bez
  przewijania.
- Zakres drużyn: siatka tygodnia i „Nadchodzące” pokazują wydarzenia
  **wszystkich** drużyn trenera (aktywna drużyna rządzi tylko statystykami
  i resztą aplikacji), więc przy >1 drużynie desktop podpisuje siatkę
  „grafik wszystkich drużyn”, a lista „Nadchodzące” — „wszystkie drużyny”.
- Jedna pigułka przy wydarzeniu łączy **oba źródła**: odpowiedzi rodziców
  (`deklaracje_obecnosci`) i wpisy z listy obecności (`obecnosc`)
  (`dashboard/PigulkaFrekwencji`, same liczby: „9 │ 2 │ 5”). Zielona liczba =
  obecni, czerwona = nieobecni, szara = ilu zawodników jeszcze nie
  odpowiedziało (kadra drużyny minus zawodnicy, o których cokolwiek wiadomo).
  Ikony ✓ ✗ 🕐 usunięto 2026-12-09 (nie mieściły się w wierszu mobilnym);
  znaczenie niosą kolory, a dla czytników ekranu `aria-label` pigułki i `title`
  każdego segmentu. Scala je `scalFrekwencje` (`lib/deklaracje.ts`) w jeden
  stan na zawodnika:
  deklaracje nakładane są pierwsze, wpisy trenera je nadpisują, więc trener
  wygrywa i to samo dziecko nie trafia do dwóch segmentów. Po rozpoczęciu zajęć
  `liczycDeklaracje: false` — zostaje sam wpis trenera, a szary stan znika.
- Widok mobilny (`DashboardAndroid` / `DashboardIos`): kolejność od góry — zajęcia do sprawdzenia,
  powitanie, lista dni, frekwencja miesiąca, „Nadchodzące”, skróty i FAB.
  Lista dni **startuje od dzisiaj** (`dniOdDzisiaj` w `lib/dashboard-prezentacja`),
  a nie od poniedziałku: w środę pierwsze dwa wiersze były dniami, które minęły,
  a dzisiejszy plan trzeba było wypatrywać w środku ekranu. Nagłówek tygodnia
  pokazuje między strzałkami sam zakres faktycznie widocznych dni
  (np. „09 gru — 13 gru”) — bez etykiety „Bieżący tydzień” i podpisu o grafiku
  wszystkich drużyn; poza bieżącym tygodniem pod zakresem zostaje link
  „Wróć do bieżącego”. Karta powitania to powitanie i „Dzisiaj · <data>” —
  bez licznika wydarzeń dnia (liczba stoi w zielonej karcie „Dziś”) i bez
  pigułki „X wydarzeń do końca tygodnia”. Plakietki aktywnej drużyny w niej nie ma:
  ta sama nazwa stoi w przełączniku w nagłówku, a plakietka „KS Wielopole 2014”
  sugerowała, że cały grafik dotyczy jednego rocznika, choć lista dni pokazuje
  wydarzenia wszystkich drużyn trenera.
- Wiersz wydarzenia w liście dni i w „Nadchodzące”: tytuł („Mecz vs. Górnik
  Zabrze”) ma całą szerokość, a plakietka rocznika przeniosła się do linii
  metadanych, między godzinę i miejsce („18:00 · 2014 · Boisko Podleśna 21b”).
  Wcześniej plakietka stała przy tytule i walczyła o miejsce z pigułką frekwencji,
  więc nazwa rywala ucinała się przedwcześnie; teraz ucina się tylko miejsce.
  Podpis dnia używa `formatLiczbeWydarzen` („10 wydarzeń”, nie „10 wydarzenia”).
- Dzisiejszy dzień nie jest wierszem listy, a **kartą** z zielonym nagłówkiem
  (gradient `ok` → `ok-strong`): plakietka dnia, etykieta „Dziś” i pigułka
  z liczbą wydarzeń (albo `wolne`). Wydarzenia leżą pod nagłówkiem na
  `bg-surface-1` i dzieli je `divide-line` — na zielonym tle kolor drużyny
  i pigułka frekwencji traciłyby kontrast, a kafelek w kafelku przy trzech
  zajęciach robiłby z karty stos pudełek. Wiersz karty jest jednolinijkowy
  (godzina, ikona typu, tytuł, rocznik, frekwencja, `>`), ma `min-h-11`
  i tylko tytuł się ucina; w pozostałych dniach rocznik nadal siedzi w linii
  metadanych razem z miejscem. Dzień bez zajęć zamyka się w samym nagłówku.
  Gdyby każdy dzień dostał akcent, dzisiejszy przestałby być punktem
  zaczepienia — reszta listy zostaje szara.
- Przełącznik drużyny w nagłówku nie ma już sztywnego limitu 120 px na nazwę —
  szerokość liczy z viewportu (`max-w-[calc(100vw-11rem)]`), więc „KS Wielopole
  2014” mieści się w całości, a pełna nazwa jest też w `title` przycisku.
- Lista mobilna ma `pb-32`: FAB „+” stoi na `bottom-[calc(4rem+var(--safe-bottom))]`
  i ma 56 px, więc sięga 120 px od dołu — mniejszy padding zostawiał ostatnie
  wiersze pod przyciskiem. Dolny pasek nawigacji ma 48 px pozycji + `py-0.5`
  kontenera (52 px treści), a `<main>` rezerwuje `4rem` + safe area.
- Karta powitania wita trenera **po imieniu** („Cześć, Adam!”), gdy konto ma
  imię w `user_metadata.imie`; bez niego zostaje „Cześć trenerze!”. Zdanie
  składa jedna funkcja `powitanieTrenera` w `lib/dashboard-prezentacja`, więc
  telefon i desktop nie mogą się rozjechać.
- Ładowanie na telefonie: szkielet **docelowego** ekranu, nie logo. Pulpit
  zapowiada kartę powitania, strzałki tygodnia i wiersze dni (kwadrat daty przy
  każdym dniu) — dokładnie to, co potem wskakuje w te miejsca. Wcześniej stał tu
  wordmark `talent.` na pełnym ekranie (`fixed inset-0`), ale przy zwykłym
  kliknięciu w menu (np. Kadra → Pulpit) czytało się to jak ponowne uruchomienie
  aplikacji: użytkownik tracił orientację, gdzie jest. Znak marki został tam,
  gdzie naprawdę znaczy „start aplikacji” — na `/start`.
- Oba zapisy odświeżają oba panele, żeby pigułki reagowały bez ręcznego
  odświeżania: deklaracja rodzica rewaliduje `/dashboard`
  (`odswiezWidoki` w `app/(rodzic)/rodzic/actions.ts`), a tapnięcie obecności
  przez trenera — `/dashboard`, `/statystyki`, `/kalendarz` i `/rodzic*`
  (`odswiezWidoki` w `app/(app)/kalendarz/[id]/obecnosc/actions.ts`).
  Wcześniej tap-to-save (`zapiszJednaObecnosc`) odświeżał tylko listę
  obecności, więc trener wracał na pulpit i widział stare plakietki — Next
  trzyma payload RSC do nawigacji wstecz, o ile trasa nie została unieważniona.
- Widok zależy od cookie `device`: `DashboardAndroid` / `DashboardIos`
  (mobile, osobne pliki w `dashboard/mobile/`) albo `DashboardClient`
  (desktop) + FAB „Nowe wydarzenie”.
- Akcje: `zapiszWynikLubNotatke` (notatka wydarzenia), `przeniesTrening` (drag&drop w kalendarzu).
- `force-dynamic`.

### 2.2 `/kadra` — lista zawodników

- Domyślnie sortowanie po **Frekwencji** (malejąco od najwyższego procentu,
  zawodnik bez odbytych zajęć = 0%, remisy po nazwisku i imieniu) — ta sama
  kolejność obowiązuje już w SSR (`lib/kadra-sortowanie.ts`) i w toolbarze, więc
  hydracja nie przestawia listy. Pigułki pozwalają przełączyć na **Rocznik**
  (malejąco) albo **Alfabetycznie** (`aria-pressed`), wyszukiwarka filtruje po
  stronie klienta, ostatnie 5 treningów to kropki statusów, procent frekwencji
  pochodzi z RPC, a znacznik „ma konto rodzica” z `zawodnik_opiekunowie`.
- Nad listą pasek `KontaRodzicow`: „Brak podpiętych rodziców” (albo
  „5 z 12 zawodników ma konto rodzica”) + zdanie „Zaproś ich z karty
  zawodnika, żeby mogli zgłaszać obecność” i link do `/instalacja`.
  Liczby biorą się z danych, które kadra już pobiera (`zawodnicy` +
  `zawodnik_opiekunowie`), więc pasek nie potrzebuje `service_role`
  i nie robi dodatkowego zapytania; przy komplecie (każdy zawodnik ma
  rodzica) i przy pustej kadrze w ogóle się nie renderuje.
- Wyszukiwarka filtruje po stronie klienta (`Szukaj zawodnika...`).
- **Mobile:** dodawanie zawodnika ma tylko FAB „+” (`NewPlayerFAB`, `< md`),
  a od `md` w górę — przycisk w pasku narzędzi; ta sama akcja nigdy nie
  występuje dwa razy na ekranie. Import ma neutralny wariant (obrys), bo
  zielony jest kolorem głównej akcji. Lista ma `pb-36` na telefonie, żeby
  ostatnie wiersze dały się przewinąć nad FAB.
- Pusty stan → „Dodaj pierwszego zawodnika”.
- Linki: karta zawodnika, edycja, import, FAB „Nowy zawodnik”.
- `force-dynamic`.

### 2.3 Zawodnicy

| Trasa | Co robi |
| --- | --- |
| `/zawodnicy/nowy` | formularz dodania (`dodajZawodnikaSchema`), redirect na `/kadra?toast=zawodnik_dodany` |
| `/zawodnicy/[id]` | karta zawodnika: dane, frekwencja, historia, opiekunowie, zaproszenia dla rodziców |
| `/zawodnicy/[id]/edytuj` | edycja danych i usunięcie zawodnika |
| `/zawodnicy/import` | import z wklejonego CSV/TSV (podgląd, walidacja, pomijanie duplikatów) |

Import: separator `\t`, `;` lub `,`; opcjonalny nagłówek; kolumny
`imię, nazwisko, rocznik, numer, pozycja, kontakt`; max 200 wierszy i 100 KB
tekstu; duplikaty rozpoznawane po parze `imię|nazwisko` (bez wielkości liter).

Nagłówek karty (`/zawodnicy/[id]`) pokazuje numer na koszulce, a gdy go nie ma —
inicjały jak na liście kadry (wcześniej stał tam myślnik, który czytał się jak
brakująca ikona). Telefon rodzica przechodzi przez `numerRodzica()` +
`formatujNumer()` z `lib/whatsapp.ts`, więc w nagłówku i pod przyciskiem
WhatsAppa widać ten sam zapis (`+48 607 393 671`), a pod telefonem pojawia się
e-mail podpiętego rodzica (`mailto:`) — oba kanały w jednym miejscu. Pigułka
rocznika jest bez ikony pucharu (kojarzyła się z trofeum lub turniejem).
Liczebniki w „Historii treningów” odmienia `odmienPoLiczbie()` z
`lib/dashboard-prezentacja.ts` — ta sama funkcja co na pulpicie, więc jest
„3 wpisy · 3 miesiące” i „3 treningi”, a nie „3 wpisów / 3 treningów”.

### 2.4 `/kalendarz` — kalendarz i wydarzenia

- Dane: wszystkie wydarzenia drużyn użytkownika z okna ±1 rok + okresy wolne
  (wszystkich drużyn — klient maluje tylko przerwy drużyny z przełącznika,
  a przycisk „Okresy wolne” w pasku miesiąca liczy je w grupach i otwiera
  panel ich zarządzania jednym tapnięciem).
  Jedno zapytanie na rok → przełączanie miesięcy bez kolejnych requestów.
- Siatka miesiąca (`SiatkaMiesiaca` z `components/`), panel dnia (`PanelDnia`),
  statystyki miesiąca (`StatystykiMiesiaca`), święta (`lib/swieta.ts`), okresy
  wolne (pomarańczowe), kolory drużyn. Tę samą siatkę i ten sam pasek
  podsumowania rysuje kalendarz rodzica (§3) — różni je tylko to, co pod nimi.
- Od `md` (desktop) pasek miesiąca jest **jednym wierszem**: nawigacja miesięcy
  po lewej, a po prawej pigułka podsumowania (rozwija cztery kategorie pod
  paskiem — na desktopie startuje otwarta), przycisk okresów wolnych i skrót
  „Dodaj” do nowego wydarzenia. Pełnoszerokościowy wiersz podsumowania został
  wyłącznie na telefonie (`< md`), gdzie pasek musi się zmieścić w 360 px.
  Siatka dostaje więcej powietrza: węższa kolumna (`md:max-w-[680px]`), sześć
  kolumn w wyborze miesiąca, wyższe kratki (`md:min-h-[68px]`), dzisiejszy
  dzień z wypełnionym kółkiem i podpisem „Dziś”, wolne dni z przerywaną
  bursztynową ramką, a legenda pokazuje podpis „Drużyny” dopiero od `md`.
  Telefon (`< md`) zostaje bez zmian.
- Legenda pod siatką jest jednocześnie **filtrem drużyn** (`filtrDruzyny:
  string | null` w `KalendarzKlient`, start: `null`). Po wejściu w Plan
  aktywne jest „Wszystkie” i widać wszystkie drużyny przypisane trenerowi;
  tapnięcie pigułki (`2014`) zawęża JEDNYM dotknięciem cały widok — siatkę
  (kropki), liczniki miesiąca, przycisk „Okresy wolne” z listą, `PanelDnia`
  i `ModalDnia`. Ponowne tapnięcie aktywnej pigułki albo „Wszystkie” wraca do
  `null`. Filtr działa przez `wydarzeniaDruzyny()` / `filtrujMapeDruzyny()` /
  `licznikiTypow()` z `lib/kalendarz-miesiac.ts` i `okresyDruzyny()` z
  `lib/okresy-wolne.ts`, więc wszystko liczy się z jednego zbioru. Filtr jest
  lokalny: nie zmienia przełącznika aktywnej drużyny w nagłówku ani ciasteczka
  sesyjnego i zostaje przy zmianie miesiąca. Pigułki są liczone z pełnego okna
  ±1 rok + lista drużyn trenera, inaczej wybrana drużyna zniknęłaby razem ze
  swoim włącznikiem. Stan aktywny: obwódka `border-ok/60`, wypełnienie
  `bg-ok/15`, pogrubienie; nieaktywne są stonowane (`text-fg-muted`, brak
  wypełnienia) z małą kolorową kropką drużyny. Wcześniej legenda była zbiorem
  „ukrytych drużyn” (`ReadonlySet`), więc tapnięcie `2014` UKRYWAŁO `2014`
  (pokazywało `2019`), a okresy wolne szły z przełącznika w nagłówku — jedno
  tapnięcie nie dawało spójnego widoku.
- Usunięcie wydarzenia z modalu dnia (`DeleteEventButton` → `usunTreningZakres`)
  wraca od razu do widoku Planu: po potwierdzeniu zamyka się okno potwierdzenia
  **i** modal dnia (`poUsunieciuWydarzenia` w `KalendarzKlient`), usunięty
  wiersz (albo cała seria po `cykl_id`) znika lokalnie przez `filtrujUsuniete()`
  z `lib/kalendarz-usuwanie.ts` — kropka dnia, licznik miesiąca i panel dnia
  przeliczają się natychmiast — a `router.refresh()` domyka stan z serwera.
  Toast „Wydarzenie usunięte” widać już nad siatką miesiąca. Przy błędzie akcji
  modal zostaje otwarty, a wydarzenie w stanie; przycisk potwierdzenia jest
  zablokowany (`loading={isPending}`), żeby nie wysłać dwóch żądań.
- Pusty dzień w panelu to jedna linia z przerywaną ramką („Nic nie zaplanowano
  na ten dzień.” + tekstowy link „+ Dodaj”), a nie trzyelementowy blok
  z pełnym zielonym przyciskiem: głównym CTA jest FAB „+”, więc mocny zielony
  przycisk obok niego dublował akcent. Przycisk „Dodaj” w nagłówku karty jest
  od `sm` zawsze (wcześniej tylko w dniach z wydarzeniami), a w pustym dniu na
  najwęższym ekranie (`< sm`) zastępuje go tekstowy link „+ Dodaj”.
- Prawa kolumna ma **wyłącznie** panel dnia. Lista okresów wolnych stała tam
  kartą: kolumna rosła w dół przy 2–3 wydarzeniach w dniu, na telefonie karta
  lądowała pod siatką (czyli poza pierwszym ekranem), a żółty baner przerwy
  pojawiał się w dwóch miejscach naraz. Teraz wejściem jest bezpośredni
  przycisk z ikoną palmy i licznikiem przerw w pasku miesiąca (N = liczba przerw
  po grupowaniu, więc „Wszystkie drużyny” liczy się jako jedna) — otwiera
  `OkresyWolneDrawer` (portal `z-[100]`, na telefonie arkusz od dołu, od `sm`
  wyśrodkowane okno, wewnętrzny scroll i safe-area). Menu „…” z eksportem PDF
  zniknęło; baner przerwy jest tylko w panelu klikniętego dnia.
- Ten sam panel (`OkresyWolnePanel`) jest też dostępny pod bezpośrednią trasą
  `/kalendarz/okresy-wolne`. Pyta wprost, kogo przerwa dotyczy: „Wszystkie
  drużyny” (domyślnie) albo wybrane drużyny z checkboxów. Na dedykowanej
  stronie formularz jest rozwinięty od razu (`domyslnieOtwarty`), a lista
  pokazuje jedną pozycję na przerwę z podpisem „Wszystkie drużyny” / nazwami
  (`grupujOkresy`, `etykietaDruzyn`). Zapis „dla wszystkich” tworzy po wierszu
  na drużynę, a usunięcie kasuje całą grupę. Wcześniej przerwa trafiała tylko
  do drużyny aktywnej w nagłówku i w kalendarzu drugiej drużyny „nie było
  wakacji”.
- Zakres dni wybiera się w **jednym kalendarzu** (`components/ZakresDat.tsx`):
  pole pokazuje `od → do` i liczbę dni („7 dni”), a klik otwiera arkusz od dołu
  ekranu z podświetlanym na żywo zakresem — po wybraniu końca arkusz zamyka się
  sam. Wcześniej stały tu dwa `DatePicker`y obok siebie: na 360 px pola ściskały
  się do „16.12.2…”, kalendarze otwierały się jeden nad drugim, a koniec dało
  się ustawić **przed** początkiem (odrzucał to dopiero serwer). Logika wyboru
  leży w `lib/zakres-dat.ts` (`lib/zakres-dat.test.ts`), więc komponent nie
  liczy dat po swojemu.
- Akcje: `przeniesTrening` (przeciąganie wydarzenia na inny dzień; walidacja
  daty + `log_audit` w `try/catch`), usuwanie, edycja, wejście w obecność.
- **Notatka wydarzenia jest dla rodziców.** Pole `treningi.notatki` w obu
  formularzach (`NowyTreningForm`, `EdytujForm`) jest podpisane „Informacja
  dla rodziców / notatka” z podpowiedzią `FormField hint` („Widzą to rodzice
  zawodników — nie wpisuj tu prywatnych uwag.”) — od prywatnych uwag jest
  `zawodnicy.notatki` („Notatki trenera” na karcie zawodnika, tylko kadra).
  Rodzic czyta notatkę na trzech ekranach przez `components/NotatkaWydarzenia.tsx`
  („Informacja od trenera: …”): `/rodzic`, `/rodzic/dziecko/[id]`,
  `/rodzic/kalendarz`. Wcześniej kolumna nie była czytana w `app/(rodzic)/**`
  w ogóle — „Zbiórka 17:30” nigdy nie docierała do rodzica.
- `?toast=` obsługuje `ToastListener`.

| Trasa | Co robi |
| --- | --- |
| `/kalendarz/nowy` | formularz wydarzenia: typ, data (`?data=YYYY-MM-DD` wypełnia pole), godzina, **czas trwania** (jeden wiersz czterech przycisków `Brak` / `60 min` / `75 min` / `90 min` — `components/CzasTrwaniaPicker.tsx`), miejsce, przeciwnik, **informacja dla rodziców / notatka** (`treningi.notatki`), gospodarz, cykl (`co_tydzien`, `co_2_tygodnie`) |
| `/kalendarz/[id]/edytuj` | edycja pojedynczego wystąpienia lub całej serii (`scope` = `single` albo `all`), usunięcie |
| `/kalendarz/[id]/obecnosc` | lista obecności: tapnięcie zapisuje od razu, a tapnięcie w ZAZNACZONY status cofa wpis trenera (`usunObecnosc` → wiersz wraca do „Nieodnotowano” albo do zgłoszenia rodzica), pasek frekwencji, zgłoszenie rodzica wchodzi jako zwykły status (bez plakietek i bez kasowania — trener koryguje je tapnięciem) razem z powodem zgłoszonym przez rodzica („Nieobecny · Choroba”); lista odświeża się sama co 20 s i przyciskiem (`AutoOdswiez`), bo zgłoszenie wpada z drugiego telefonu; bez przełącznika drużyny w nagłówku, a strzałka wstecz wraca tam, skąd przyszliśmy (`?powrot=pulpit|kalendarz|statystyki`, domyślnie kalendarz) |
| `/kalendarz/okresy-wolne` | lista i formularz okresów wolnych (wejście: bezpośredni przycisk 🌴 z licznikiem w pasku miesiąca otwiera drawer na `/kalendarz`); zapis dla wszystkich albo wybranych drużyn, max rok, usunięcie całej grupy |
| `/kalendarz/eksport` | **plan tygodnia do wydruku** (`?tydzien=YYYY-MM-DD` + filtr `?druzyna=<uuid>` / „Wszystkie”): podgląd A4 z jednego szablonu `components/PlanTygodniaDokument.tsx` (herb klubu 54×54 tylko gdy jest, po prawej sam napis `talent.`, legenda kolorów typów, 7 kart dni, w każdym wydarzeniu kolumna `Notatki` i — tylko u trenera — `Notatki trenera` z pustymi liniami, stopka z kodem QR). Akcje: `Drukuj / Zapisz PDF` (`window.print()`) i `Udostępnij na WhatsApp` (Web Share API z gotową wiadomością na grupę, fallback: schowek + link `wa.me/?text=`); tydzień przewijany strzałkami, filtr drużyn jako pigułki |

Zasady kalendarza:

- **Jedna drużyna = jedna godzina dnia.** `sprawdzKolizje()` blokuje zapis,
  gdy w tym samym dniu i godzinie jest już inne wydarzenie (także przy serii).
- Seria: max 52 wystąpienia, `cykl_id` wspólny; przy edycji „cała seria”
  zmienia się godzina/miejsce/typ, ale nie dni.
- **Czas trwania** (`treningi.czas_trwania_min`) jest opcjonalny i domyślnie
  pusty (`Brak` = `null`). Formularz dodawania i edycji pokazuje jedną linię
  czterech przycisków (`Brak` / `60 min` / `75 min` / `90 min`,
  `components/CzasTrwaniaPicker.tsx`), a Zod (`lib/schemas.ts`) przyjmuje
  wyłącznie `null`, `60`, `75` i `90`. Wartość leci na każdy termin serii oraz
  przy edycji „to wystąpienie” i „cała seria”. W bazie trzymamy **liczbę minut**,
  nie godzinę końca, więc zmiana godziny startu sama przelicza przedział
  u rodzica. Pulpit trenera (`/dashboard`) i RPC `get_treningi_z_frekwencja`
  zostają bez zmian — trener widzi tam tylko godzinę rozpoczęcia.
- Godzina jest trzymana jako tekst `HH:MM`; porównania normalizują `HH:MM:SS`.

### 2.5 `/statystyki`

- Presety: ostatnie 30 dni, ostatnie 3 miesiące, „Ten sezon” (1.08–30.06),
  cały okres; dodatkowo konkretny miesiąc (`?okres=month&m=YYYY-MM`).
- Dane: RPC `get_statystyki_druzyny` (stats + ranking + 6 miesięcy wykresu)
  i `get_miesiace_druzyny` (dropdown). Tylko treningi z `data <= CURRENT_DATE`.
- Kafle: liczba treningów, wpisy, obecni, procent ogółem, treningi bez wpisów,
  ranking z brakami, osoby poniżej 70%, wykres miesięczny, najlepszy miesiąc.
- Linki „popraw obecność” prowadzą do `/kalendarz/[id]/obecnosc`.
- Nagłówek z plakietką „tylko aktywna drużyna: <nazwa>” (`PlakietkaDruzyny`,
  R14) — ekran liczy jedną drużynę, w przeciwieństwie do pulpitu i kalendarza,
  które pokazują wszystkie drużyny trenera.
- **Eksport pod telefon:** na `< md` pasek akcji pod kaflami KPI ma dwie równe
  kolumny (`grid grid-cols-2`, `min-h-[44px]`) — `PDF (A4)` i `Porównaj`;
  eksport `CSV` jest celowo ukryty i zostaje tylko w nagłówku desktopu
  (`>= md`, razem z `Porównaj kwartały` i `Podgląd PDF (A4)`). Podgląd
  `/statystyki/druk` ma na ekranie pasek `druk-ukryj`: `Wróć`,
  `Zapisz / Drukuj PDF` (`window.print()`) i `Udostępnij podsumowanie`
  (`navigator.share` → schowek z toastem, tekst z `lib/raport-udostepnij.ts`).

### 2.6 `/sezon`

- Tylko `mecz` i `sparing`. Zapytanie pobiera je od najnowszych, ale kolejność
  na liście ustala `lib/sezon-miesiace.ts` w czasie warszawskim: **miesiąc
  przeszły** malejąco (najnowszy wynik u góry), **przyszły** rosnąco (najbliższy
  mecz pierwszy — `10 sty` przed `31 sty`), **bieżący/mieszany** — najpierw
  zaplanowane rosnąco, pod nimi rozegrane malejąco.
- Domyślny miesiąc przy wejściu: bieżący (jeśli ma mecze), inaczej najbliższy
  nadchodzący, a gdy przyszłości już nie ma — najnowszy z rozegranych.
- Para liczona przez `paraMeczu()`: gospodarz zawsze pierwszy, nasza drużyna
  zmienia stronę zależnie od `is_home` (NULL = u siebie).
- Wynik liczony **z perspektywy naszej drużyny** (`wynikDlaNas()`), więc wygrany
  wyjazd 1:3 jest zielony, a przegrany dom 1:3 czerwony.
- Pole wyniku: tekst + `inputMode="numeric"`, max 2 cyfry, bez wiodących zer.
- Zapis: `zapiszWynikMeczu` (walidacja liczb, `revalidatePath`).
- Karta bilansu (dwa wiersze, `lib/sezon-bilans.ts` → `bilansLaczny()`):
  `BILANS · X meczów` (polska odmiana) po lewej i `N zaplanowane` po prawej
  (tylko gdy > 0), pod spodem pigułki `W`/`R`/`P` (`tabular-nums`) oraz
  `Bramki X:Y (+n)`. Liczona z **całego sezonu** (mecze + sparingi razem), więc
  podgląd innego miesiąca nie zmienia dorobku na `0 W · 0 R · 0 P`. Linia
  „Skuteczność XX%” została usunięta razem z `procentWygranych()`.
- Pasek miesięcy pod kartą bilansu (Wariant C): `‹ Miesiąc Rok ›` +
  `Wszystkie` (`aria-pressed`), w jednej linii także na 360 px (środek
  `min-w-0 flex-1 truncate`, strzałki po 44 px celu dotyku). Lista miesięcy to
  wyłącznie miesiące z co najmniej jednym spotkaniem; `Wszystkie` rozwija
  wszystkie miesiące z nagłówkami (`GRUDZIEŃ 2026`) i licznikiem, a `‹`/`›`
  w tym trybie automatycznie z niego wychodzą. Przy jednym miesiącu w sezonie
  przycisk `Wszystkie` jest ukryty, a strzałki wyłączone.
- Nagłówek bez plakietki „tylko aktywna drużyna: <nazwa>” — aktywną drużynę
  pokazuje przełącznik w `TopBar`; plakietka (`PlakietkaDruzyny`) zostaje na
  `/statystyki`.
- Telefon (`< md`): karta meczu ma kompaktowy układ dwuwierszowy w stylu
  Flashscore. Górny pasek metadanych (`flex items-center justify-between gap-2
  pb-2 mb-2 border-b border-line/60`): po lewej data z godziną w jednej linii
  (`whitespace-nowrap tabular-nums`, np. `Niedz., 20 gru · 11:00` — nie łamie
  się na 360 px), po prawej typ wydarzenia (ikona + `Mecz`/`Sparing`/`Turniej`)
  i kompaktowa plakietka `D`/`W`. Pod nim drużyny jedna pod drugą (gospodarz,
  potem gość — pełna szerokość karty, `truncate` tylko jako zabezpieczenie),
  aktywna drużyna z kropką koloru drużyny i `font-bold`, przeciwnik
  `font-medium`; brak wpisanego przeciwnika to pełny, wyciszony kursywą opis
  `Rywal do uzupełnienia` (`PRZECIWNIK_ZAPASOWY`, bez ucinania). Po prawej
  wąski slot wyniku `w-[76px]` z celem dotyku min. 48 px i `touch-action:
  manipulation`, więc karty nie skaczą szerokością między stanami: wynik
  (dwie cyfry jedna pod drugą, kolory semantyczne z perspektywy naszej
  drużyny, `aria-label` z rezultatem i „edytuj wynik”), zaległy mecz bez wyniku
  (przerywana ramka, `– : –` + ołówek, `aria-label="Wpisz wynik"`) i mecz
  zaplanowany (wyciszony slot `Plan.` z tym samym `aria-label`). Rozróżnienie
  „rozegrany / zaplanowany” liczy `wydarzenieZakonczone()` z
  `lib/sezon-termin.ts` w strefie `Europe/Warsaw`. Od `md` układ zostaje bez
  zmian (jedna linia: data i para po lewej, wynik po prawej).

### 2.7 `/druzyny`, `/druzyny/nowa`, `/druzyny/[id]/edytuj`

| Trasa | Co robi |
| --- | --- |
| `/druzyny` | lista drużyn, liczba zawodników, rola (Kierownik/Trener), aktywacja, edycja tylko dla admina |
| `/druzyny/nowa` | tworzy drużynę, ustawia cookie aktywnej drużyny, redirect na `/dashboard`; boks „dostałeś link z zaproszeniem? nie twórz drużyny" dla pustego konta i redirect na `pending_team_invite_token` |
| `/druzyny/[id]/edytuj` | nazwa/rocznik/kolor, logo, skład kadry, zaproszenia, usunięcie drużyny (tylko właściciel/admin) |

Zaproszenia do kadry: jednorazowy link ważny 7 dni, `token_hash` w bazie,
wymagane zalogowanie na zaproszony e-mail. Właściciel zaprasza `admin`/`trener`;
kierownik (`admin` w `druzyna_czlonkowie`) tylko `trener`. Link trzeba skopiować
i wysłać własnym kanałem — te zaproszenia nie mają kanału mailowego. Mail
wysyła tylko zaproszenie **dla rodzica** z karty zawodnika (§4.3, `lib/email.ts`).

### 2.8 `/profil`, `/profil/pomoc`, `/ustawienia`

- `/profil`: **przekierowanie na `/ustawienia`** (`redirect()`) — dawne drugie
  wejście do konta zniknęło, żeby nie było dwóch ekranów z tym samym
  formularzem (`ProfilForm`). Trasa zostaje, bo prowadzą do niej stare linki
  (mail po zmianie e-maila, `/auth/update-password`, `/auth/error`). Własny
  `loading.tsx` skasowany razem z ekranem. Logo klubu (dawniej też tutaj)
  jest w `/druzyny/[id]/edytuj`.
- `/profil/pomoc`: formularz feedbacku (`zgloszenieSchema`) → tabela
  `zgloszenia`; link „Zgłoś problem / pomysł” stoi w Ustawieniach, a przycisk
  powrotu prowadzi na `/ustawienia`.
- `/ustawienia`: **profil na samej górze** (imię/nazwisko to jedyna rzecz,
  po którą naprawdę się tu wchodzi — motyw i push dotyczą urządzenia), niżej
  motyw, push (z blokadą dla demo), **zgody i dokumenty** (wersje regulaminu
  i polityki z `user_consents` + data akceptacji), **dane i prywatność**
  (kopia zapasowa JSON `GET /api/export/backup`, link do `/profil/pomoc`),
  wylogowanie, strefa niebezpieczna.
  Karta „Powiadomienia” jest jedna: `PushToggle` wchodzi do niej jako treść
  (bez własnej ramki i drugiego tytułu), a jej podtytuł mówi o alertach
  z deklaracji obecności w obie strony — push leci zarówno przy „nieobecny”,
  jak i przy „obecny”. Karta rodzica (`/rodzic/ustawienia`) ma własny
  podtytuł: „Zmiany planu i przypomnienia o zajęciach”.
- Sekcje przeniesione z `/profil` (zgody, eksport, formularz opinii) mają ten
  sam odczyt i ten sam link co dawniej — bez nich redirect zabrałby jedyne
  wejście do RODO i eksportu danych (`lib/profil-akcje.test.ts` tego pilnuje).

### 2.9 `/klub` — moduł klubu (kierownik)

| Element | Co robi |
| --- | --- |
| wejście | sidebar (`BottomNav`, grupa KONTO) i arkusz „Więcej” na telefonie — oba filtrowane flagą `pokazKlub` z layoutu `(app)` (kierownik choćby jednej drużyny: `drużyny.some(d => d.rola === 'admin')`), a także dyskretne linki na `/druzyny` i w `/ustawienia` |
| dostęp | `app/(app)/klub/page.tsx`: brak sesji → `/auth/login`, rodzic-only → `/rodzic`, konto bez roli `admin` → `/dashboard`; lista drużyn wyłącznie z `druzynyZarzadzane()` (`lib/klub.ts`) |
| zakładki | `?tab=przeglad` (Przegląd klubu), `?tab=raporty` (Raporty PDF / CSV), `?tab=obiekty` (Obiekty), `?tab=klub` (Klub i Własność), `?tab=dziennik` (Dziennik zmian) — `TABY_KLUBU` + `normalizujTabKlubu()` (nieznana wartość = przegląd), przełącznik `KlubTabs.tsx` (pigułki przewijane w poziomie, bez łamania wiersza na 360 px) |
| obiekty | `?tab=obiekty` (`ObiektyKlubu.tsx`): filtr „Wszystkie zarządzane” / konkretna zarządzana drużyna (`?tab=obiekty&druzyna=<uuid>`, obce id ignorowane przez `normalizujFiltrObiektow()`), lista posortowana `czy_domowy` → alfabetycznie (`filtrujObiektyDruzyny()`), plakietka `Domowy`, kropka i nazwa drużyny w widoku zbiorczym, adres z linkiem do map (wyłącznie `https://`, `rel="noopener noreferrer"`), akcje `Edytuj`/`Usuń` z potwierdzeniem; formularz dodawania z checkboxami zarządzanych drużyn (domyślnie wszystkie zaznaczone) i edycja w obrębie jednej drużyny |
| raporty pod telefon | w `RaportyKlubu.tsx` link `Eksport CSV` ma `hidden md:inline-flex`, a pod przyciskami widnieje notka `md:hidden` („Eksport CSV jest dostępny na komputerze…”); `Drukuj / Zapisz PDF (A4)` i podgląd tabeli zostają na każdej szerokości, a `/klub/raport-druk` ma ten sam pasek `druk-ukryj` co `/statystyki/druk` (`Wróć`, `Zapisz / Drukuj PDF (A4)`, `Udostępnij podsumowanie`) |
| dane | `service_role` (`lib/klub-serwer.ts`) po stronie serwera — kierownik widzi skumulowane dane wszystkich zarządzanych drużyn, czego RLS per drużyna nie pokaże |
| akcje | `app/(app)/klub/actions.ts`: herb klubu (`club-logos`), przekazanie roli właściciela, usunięcie drużyny, okresy wolne — każda z `requireTeamRole(['admin'])` |

Kierownik nie ma osobnej, szóstej ikony w dolnej kapsule: na telefonie moduł
otwiera się z arkusza „Więcej” (`PozycjaWiecej`), gdzie `/klub` stoi między
Drużynami a Ustawieniami. Podświetlenie liczy `czyPozycjaAktywna('/klub',
'/klub')` — `/klub` jest zwykłą pozycją `ITEMS.klub`, więc alias w
`lib/nawigacja.ts` nie jest potrzebny (`lib/nawigacja.test.ts` pilnuje, że na
`/klub` świeci dokładnie jedna pozycja).

## 3. Panel rodzica `(rodzic)`

Layout: nagłówek z logo (herb klubu albo sygnet `t.` w pełnym wypełnieniu
kafelka 60×60, bez ramki, tła i paddingu), nawigacja pigułkowa od `md`, dolna
nawigacja na telefonie (Panel / Kalendarz / Ustawienia, min. 56 px, `prefetch`
RSC jawnie włączony, żeby przejście na Kalendarz reagowało natychmiast),
opcjonalny skrót „Panel trenera” dla rodzica, który jest też kadrą. Dane dzieci
(wraz z drużyną i `logo_url`) pobiera wspólne, cache'owane per żądanie
`getDzieciRodzica()` (`lib/rodzic.ts`) — layout i strona nie odpytują
`zawodnik_opiekunowie` / `druzyny` drugi raz.

| Trasa | Co pokazuje |
| --- | --- |
| `/rodzic` | powitanie imieniem, karty dzieci z frekwencją, najbliższe wydarzenia z deklaracją jednym kliknięciem (kafelek z ikoną typu + data z godziną razem — bez skrótów typu „MEC”; gdy trener ustawił czas trwania, w miejscu godziny startu stoi przedział `17:00–18:30`) oraz **informacja od trenera** (`treningi.notatki`); w nagłówku sekcji „Najbliższe wydarzenia” link **„Plan tygodnia (PDF / Druk)”** → `/rodzic/kalendarz/eksport` (nie w górnym nagłówku, żeby na telefonie został samym powitaniem) |
| `/rodzic/dziecko/[id]` | kartę dziecka, historię obecności, historię deklaracji (30), najbliższe zajęcia (z informacją od trenera), kontakt do trenera (`mailto:`) |
| `/rodzic/kalendarz` | miesiąc (`?miesiac=YYYY-MM`) z wydarzeniami drużyn dzieci, statusami trenera, deklaracjami, informacją od trenera oraz okresami wolnymi i świętami; własny `loading.tsx` (szkielet paska miesiąca, siatki 7 kolumn i listy) pokazuje się od razu po tapnięciu zakładki |
| `/rodzic/kalendarz/eksport` | plan tygodnia do wydruku dla rodzica (`?tydzien=YYYY-MM-DD`): ten sam arkusz A4 co u trenera, ale w trybie `rodzic` — **bez kolumny `Notatki trenera`** i wyłącznie z zajęciami drużyn dzieci (`pobierzPlanTygodniaRodzica()` pyta tylko o drużyny z `getDzieciRodzica()`, a RLS `players_select_parent` nie odda obcej drużyny). Poza layoutem `(rodzic)` (czysty arkusz); na ekranie `Drukuj / Zapisz PDF`, „Wróć do kalendarza” (`/rodzic/kalendarz`) i strzałki tygodnia |
| `/rodzic/ustawienia` | **profil na samej górze**, potem motyw, **przełącznik push** (`PushToggle` — ten sam co u trenera; blokada tylko dla konta demo, od 2026-12-25 rodzic włącza powiadomienia i wysyła test), zmiana hasła, wylogowanie, usunięcie konta |

Zasady panelu rodzica:

- Widzi **wyłącznie własne dzieci** i wydarzenia drużyn, w których ma rolę
  `rodzic` (`is_parent_of`, `parent_has_team`).
- „Najbliższe zajęcia” = zajęcia, które **jeszcze się nie zaczęły** (filtr
  `data > dziś OR (data = dziś AND godzina >= teraz)`), limit 5.
- **Informacja od trenera** (`treningi.notatki`) stoi na każdym wydarzeniu,
  które rodzic widzi — panel (3 najbliższe), karta dziecka (5 najbliższych)
  i kalendarz miesiąca. `lib/rodzic.ts` dociąga kolumnę w trzech zapytaniach
  o `treningi`, a renderuje ją jeden komponent `components/NotatkaWydarzenia.tsx`
  („Informacja od trenera: …”, `whitespace-pre-wrap`). Pusty tekst = brak bloku.
- **Przedział godzin zamiast godziny startu.** Gdy wydarzenie ma ustawiony
  `treningi.czas_trwania_min`, każdy ekran rodzica (panel, karta dziecka wraz
  z historią i deklaracjami, kalendarz, modal dnia) pokazuje
  `formatujPrzedzialGodzin()` — np. `17:00–18:30`. Przy `NULL` zostaje sama
  godzina (`17:00`), dokładnie jak dotąd; osobnej pigułki „90 min” nie ma.
  `lib/rodzic.ts` dociąga kolumnę we wszystkich zapytaniach o `treningi`
  (także w joinach historii i deklaracji).
- Deklaracja jednym kliknięciem: `obecny` / `nieobecny` (w OBIE strony), powód
  opcjonalny — lista powodów pokazuje się tylko przy widocznej nieobecności
  (własne zgłoszenie **i** ostatni zapis = „nieobecny”) i można ją uzupełnić
  później. Po rozpoczęciu zajęć przyciski znikają, a akcja i tak odrzuci zapis.
- Status na obu ekranach rodzica to **ostatni zapis**, obojętnie kto go zrobił
  (`ostatniZapis`): podświetlony przycisk, plakietka w „Twoich deklaracjach
  obecności” i kalendarz liczą się z `deklaracje_obecnosci.updated_at` kontra
  `obecnosc.updated_at`. Trener koryguje zgłoszenie tapnięciem, więc rodzic
  widzi jego decyzję i dopisek „Trener zapisał: … · Twoje zgłoszenie: …” —
  wcześniej zostawało mu własne, nieaktualne już zgłoszenie (u trenera
  „Nieobecny”, u rodzica zielone „Obecny”). Powody i „Wyczyść” należą tylko
  do własnej deklaracji rodzica i tylko dopóki jej nieobecność jest widoczna —
  gdy trener zapisze „obecny” (dziecko przyszło), panel znika razem z powodem
  („etykietaPowoduNieobecnosci” daje `null`), a powód wraca po cofnięciu wpisu
  trenera.
- Panel (`/rodzic`) i karta dziecka odświeżają się same co 20 s i przyciskiem
  (`AutoOdswiez`): trener zmienia status w trakcie zajęć, a rodzic widzi to bez
  przeładowania strony. Wcześniej trzeba było ręcznie odświeżać, żeby zobaczyć
  korektę trenera.
- Etykiety „dziś / jutro / za N dni / trwa” liczy `lib/rodzic-czas.ts`
  w strefie `Europe/Warsaw` (serwer Vercela chodzi w UTC).
- Push o deklaracjach obecności (nieobecność **i** potwierdzenie obecności)
  dostaje **kadra**, nie rodzic. Rodzic dostaje natomiast własne alerty
  (przełącznik w `/rodzic/ustawienia`): odwołane i przywrócone zajęcia,
  istotną zmianę planu (data, godzina albo miejsce) oraz przypomnienie dzień
  przed zajęciami — dlatego karta „Powiadomienia” w jego ustawieniach ma
  podtytuł „Zmiany planu i przypomnienia o zajęciach”.
- `/rodzic/kalendarz` pobiera wydarzenia miesiąca i okresy wolne równolegle
  (`Promise.all`), a wpisy `obecnosc` i `deklaracje_obecnosci` wyłącznie dla
  `trening_id` z tego miesiąca — też równolegle; przy pustym miesiącu oba
  zapytania są pomijane. `druzynaIds`/`zawodnikIds` pochodzą z jednego,
  współdzielonego `getDzieciRodzica()`.
- `/rodzic/kalendarz` rysuje **tę samą siatkę co trener**
  (`components/SiatkaMiesiaca.tsx`): numer dnia zamiast godziny w kratce, kropki
  wydarzeń w kolorach drużyn, bursztynowe okresy wolne (ferie, przerwa
  świąteczna) i czerwone numery świąt ustawowych, plus pasek podsumowania
  miesiąca nad siatką. Wcześniej rodzic dostawał własne kratki z ramkami
  i godzinami i nie widział przerw, które trener już zaznaczył — „pusty”
  miesiąc wyglądał jak brak planu. Pod siatką stoi karta „Przerwy i dni wolne”
  z nazwą i zakresem każdej przerwy, a przy dniu z zajęciami plakietka przerwy
  lub święta. Siatka rodzica jest tylko do odczytu (bez `onWybierz`), a miesiąc
  zmienia się linkiem `?miesiac=`, bo rodzic nie planuje zajęć.

## 4. Najważniejsze przepływy

### 4.1 Rejestracja i logowanie

```
/auth/sign-up → Supabase signUp (email, password, accepted_terms)
   emailRedirectTo = /auth/confirm?next=<safeNext(next)>
   → /auth/sign-up-success (jeśli wymagane potwierdzenie)
   → link w mailu → /auth/confirm?token_hash=…&type=signup (szablon własny)
                    albo /auth/confirm?code=… (domyślny {{ .ConfirmationURL }})
   → ekran z przyciskiem (GET nie zużywa tokenu)
   → POST /auth/confirm/verify → sesja + ensureConsentRecord() (303)
   → celPoPotwierdzeniu(): next → pending_invite_next → pending_team_invite_token → /dashboard
```

Kontekst zaproszenia jest przenoszony **trzema niezależnymi kanałami**,
bo szablon maila w panelu Supabase bywa inny niż zakłada aplikacja:

1. `emailRedirectTo` z `next` (np. `/zaproszenia/<token>`). Działa, gdy szablon
   używa `{{ .ConfirmationURL }}` albo dokleja `{{ .RedirectTo }}`.
2. Ciasteczko `pending_invite_next` (30 min, `Path=/`, `SameSite=Lax`)
   zapisywane przez formularz rejestracji, gdy `next` prowadzi na zaproszenie;
   kasowane po przyjęciu zaproszenia.
3. `pending_team_invite_token` w metadanych konta (zapisywany przy rejestracji).
   Ratuje sytuację, gdy klient poczty (WP Poczta w Safari) otworzy link bez
   query — `/auth/confirm` odbuduje `/zaproszenia/<token>` z metadanych.

Dlatego `/auth/confirm` przyjmuje zarówno `token_hash` + `type`, jak i `code`
(PKCE) — wcześniej wariant z `code` kończył się „Brak tokenu”, a rodzic lądował
na `/dashboard` z „Wybierz drużynę”. Drugi strzał `POST /verify` (skaner poczty,
podwójne kliknięcie) nie kończy się już błędem: po nieudanej weryfikacji trasa
sprawdza `getUser()` i przy istniejącej sesji przekierowuje na cel. Wymagania
wobec panelu Supabase (Email Templates + Redirect URLs) opisuje
[`docs/notatka-2026-12-13-mail-zaproszenia.md`](../notatka-2026-12-13-mail-zaproszenia.md).

Google: `/auth/login` → provider → `/auth/callback?code=…` → sesja →
`ensureConsentRecord()` → `safeNext(next, pendingTeamInvite ?? '/dashboard')`.

Hasło: `/auth/login` → `signInWithPassword()` (ciasteczka sesji zapisane
w przeglądarce) → **twarda nawigacja** `window.location.assign(celPoLogowaniu(next))`.
Świadomie nie `router.push()`: na iPhonie w trybie PWA `router.refresh()` wołane
w tej samej klatce co `push` anulowało nawigację, której App Router jeszcze nie
wysłał — po `200 OK` z `/auth/v1/token` nie leciało już żadne żądanie (ani RSC do
Vercela, ani `/rest/v1`), a przycisk wisiał na „Logowanie...”. Twarde
przeładowanie wysyła świeże ciasteczka sesji i oddaje `307` (`/dashboard` →
`/rodzic`, bo layout `(app)` przekierowuje opiekuna) przeglądarce, bez udziału
App Routera. Cała obsługa siedzi w `lib/auth/logowanie-haslem.ts` (funkcja nigdy
nie rzuca, więc formularz zawsze zdejmuje stan ładowania w `finally`) i jest
pokryta `lib/auth/logowanie-haslem.test.ts` (13 testów).

Tę samą twardą nawigację (`przekierujTwardo()`) robi rejestracja:
`signUp()` z auto-potwierdzeniem kończy się zapisem ciasteczek sesji, więc
`router.push()` + `router.refresh()` w `app/auth/sign-up/page.tsx` miało
identyczne ryzyko zawieszenia formularza na „Tworzenie konta...”. Tam też jest
`try/finally`, więc błąd i wyjątek (np. zablokowany zapis zgody) kończą się
komunikatem, a nie spinnerem.

### 4.2 Zaproszenie do drużyny

```
trener/kierownik → /druzyny/[id]/edytuj → createTeamInvite(email, rola)
   → link /zaproszenia/<64 hex> (ważny 7 dni, jednorazowy)
   → zaproszony loguje się / rejestruje (next=…)
   → acceptTeamInvite() → RPC accept_team_invite(hash)
        ├─ rola trener/admin → /dashboard
        └─ rola rodzic     → wpis w zawodnik_opiekunowie → /rodzic
```

### 4.3 Zaproszenie rodzica z karty zawodnika

`/zawodnicy/[id]` → `createParentInvite(zawodnikId, { email?, telefon? })` →
link z rolą `rodzic` i `zawodnik_id`. Po akceptacji powstaje członkostwo
`rodzic` oraz powiązanie `zawodnik_opiekunowie`. Poprzednie aktywne zaproszenie
dla tej samej pary (dziecko, kontakt) jest unieważniane — przy zaproszeniu „na
numer” kluczem jest `telefon`, więc dwa różne e-maile pod tym samym numerem
nadal oznaczają jednego rodzica.

Kontakt jest opcjonalny po obu stronach: **e-mail**, **numer** albo oba.

| Co podał trener | Co sprawdza `accept_team_invite` | Konsekwencja |
| --- | --- | --- |
| e-mail | `lower(auth.users.email)` = adres z zaproszenia | tylko wskazane konto dołączy; klasyczny link |
| numer | nic — autoryzuje token | konto może być założone na dowolny adres (także Google) |
| oba | e-mail | numer jest wtedy tylko kanałem dostawy |

Przy zaproszeniu „na numer” link działa jak magic link: 32 losowe bajty,
7 dni, jednorazowo, cofnięcie przez trenera. Numer trafia do bazy
znormalizowany (`48600100200`), a na publicznej stronie zaproszenia widać go
zamaskowanego (`+48 600 ••• •20`) — rodzic rozpoznaje swój numer, ale pełny
kontakt nie wycieka, gdy link zostanie przekazany dalej.

Obok „Kopiuj” (sam link) karta ma „Kopiuj wiadomość z instrukcją instalacji”:
schowek dostaje gotowy tekst z `trescWiadomosciDlaRodzica()` — link
zaproszenia, kroki dodania ikony na iPhone i Androidzie, ostrzeżenie
o okienku WhatsAppa i adres `/instalacja`. Trener wkleja to w grupę rodziców,
nic nie dopisując. Karta instalacji (`PWAInstallPrompt wariant="rodzic"`)
pokazuje się już przy **pierwszym** wejściu w panel, bo tam rodzic ma
motywację — na iPhone bez instalacji push w ogóle nie działa.

Trzeci kanał to **„Wyślij zaproszenie na WhatsApp”** (`lib/whatsapp.ts`):
link `wa.me/<numer>?text=…` otwiera czat z rodzicem i wypełnionym polem
wiadomości (ta sama treść co w schowku), więc wysyłka to jedno tapnięcie
w WhatsAppie zamiast kopiuj–przełącz–wklej. Gdy linku jeszcze nie ma, ten sam
przycisk nazywa się **„Zaproś i wyślij na WhatsApp”** i robi obie rzeczy naraz:
tworzy zaproszenie na numer z karty i przenosi trenera do czatu
(`window.location.assign`, a nie `window.open` — przeglądarki blokują okna
otwierane po `await`). Przeniesienie dzieje się **tylko na telefonie**: na
komputerze `wa.me` prowadzi do WhatsApp Web, które bez połączonego telefonu
pokazuje ekran z kodem QR — trener traciłby widok zaproszenia, a wiadomość
nigdzie by się nie przygotowała, więc tam zostaje sam link „Wyślij zaproszenie
na WhatsApp”. Podpowiedź pod przyciskiem (`podpowiedzWhatsApp`) mówi zależnie
od platformy, czy wiadomość przygotuje się w aplikacji, czy skończy na ekranie
logowania WhatsApp Web, a po utworzeniu zaproszenia toast podpowiada, żeby
kliknąć ten link. Jeśli trener wpisał e-mail, zaproszenie dostaje oba
kontakty i wtedy `accept_team_invite` nadal wymaga logowania na ten adres.
Numer bierze się wyłącznie
z `zawodnicy.kontakt_rodzica` (pole „Kontakt do rodzica”, `type="tel"`);
`zawodnik_opiekunowie` nie ma kolumny telefonu, więc nie da się adresować
wiadomości per konto, a `zawodnik_consents` to pozostałość Sprintu 1 bez
migracji w repo — bramka `check:rpc` nie pozwala po nią sięgać. Bez numeru
zamiast przycisku pojawia się podpowiedź z linkiem do edycji zawodnika.
WhatsApp w tym trybie **nie wysyła nic sam** — wypełnia pole i czeka na
„Wyślij”; wysyłka automatyczna wymaga WhatsApp Business API (konto Meta,
zweryfikowany numer, zatwierdzony szablon, zgoda odbiorcy, opłata za rozmowy).

Kolejność akcji idzie za tym, co trener ma pod ręką: numer z karty jest już
wpisany, więc **WhatsApp jest jedynym pełnym, zielonym przyciskiem** na górze
sekcji, a e-mail stoi pod nim jako akcja drugorzędna (biały przycisk z ramką,
nagłówek „Albo e-mail rodzica”). Wcześniej dwa równorzędne zielone przyciski
kazały wybierać między tym samym, choć e-mail wymaga przepisania adresu.
Wyjaśnienie pod formularzem to jedno zdanie („Link ważny 7 dni — rodzic
zobaczy wyłącznie dane swojego dziecka.”) — szczegóły techniczne (Resend,
magic link) zostały w notce, która pojawia się tylko wtedy, gdy są naprawdę
potrzebne. Bez numeru w karcie to e-mail jest jedyną akcją i wtedy przycisk
„Utwórz link” dostaje wariant zielony, a nad formularzem stoi podpowiedź
z linkiem do edycji zawodnika.

Czwarty kanał (i jedyny w pełni automatyczny) to **mail** (`lib/email.ts`):
gdy trener podał e-mail, `createParentInvite` po zapisaniu zaproszenia
kolejkuje w `after()` wysyłkę przez Resend — po odpowiedzi dla trenera, więc
kliknięcie nie czeka na API poczty. Treść składa `mailZaproszenia()`
(`lib/zaproszenia-mail.ts`): temat „Zaproszenie do Talent — <zawodnik>”, wersja
tekstowa z tym samym blokiem co WhatsApp (własne pierwsze zdanie z nazwą
drużyny) i HTML z przyciskiem do zaproszenia oraz escapowaniem danych z bazy.
Link jest absolutny — bazę bierzemy z nagłówków żądania (`x-forwarded-host`),
więc zaproszenie wysłane z preview prowadzi na preview, a nie na produkcję.

Mail **nie zastępuje** adresu w zaproszeniu: nadal jest on warunkiem przyjęcia
(`accept_team_invite`), tylko teraz jest też kanałem dostawy. Dlatego mail mówi
wprost, że konto trzeba założyć na ten sam adres. Bez `RESEND_API_KEY` akcja
zwraca `mail: 'brak-konfiguracji'`, a karta pokazuje notkę, że link trzeba
wysłać samodzielnie (WhatsApp, schowek, własna skrzynka).

### 4.4 Deklaracja obecności i push

```
rodzic klika „Nieobecny” + powód albo „Obecny”
  → ustawDeklaracje() (walidacja, limit 80/h)
  → INSERT/UPDATE deklaracje_obecnosci
  → czyPowiadomicKadre()  (zmiana statusu? przy obecności minęło 2 min?)
  → after(): powiadomKadreOZgloszeniu()
       → kadraDruzyny() (service_role)
       → policzDeklaracje() — licznik zgłoszeń wydarzenia (tylko obecność)
       → wyslijPush() (VAPID, TTL 12 h)
       → sw.js pokazuje powiadomienie → klik → /kalendarz/[id]/obecnosc
```

Push leci przy **każdej zmianie** deklaracji — nie tylko przy nieobecności:

| Status | Tytuł | Tag | Pasek powiadomień |
| --- | --- | --- | --- |
| `nieobecny` | `Nieobecność zgłoszona` | `nieobecnosc-{zawodnikId}-{data}` | osobny alert na każde zgłoszenie |
| `obecny` | `Obecność zgłoszona` | `obecnosc-{treningId}` | **jeden** alert na wydarzenie — kolejne potwierdzenia go zastępują |

Pełne imię i nazwisko stoi na **początku treści** (`Jan Nowak · 12.12.2026 ·
Wyjazd. …`), a nie w tytule: system obcina długie tytuły i z „Zgłoszona
nieobecność: Jan Nowak” zostawało „Jan Now…”. Treść nie powtarza nazwy
aplikacji — etykietę „from Talent” dopisuje system (przeglądarka/PWA), nie
payload, dlatego nie da się jej usunąć z kodu; można tylko nie dublować jej
w treści.

Treść pusha o obecności niesie licznik zgłoszeń („8 obecnych, 1 nieobecny”),
więc trener jednym spojrzeniem wie, ilu zawodników już odpowiedziało. Obecność
to codzienność — alert per zawodnik zamieniłby pasek powiadomień w kilkanaście
wpisów przed każdym treningiem, dlatego tag jest wspólny dla wydarzenia.
Błąd licznika nie blokuje pusha: treść leci wtedy bez liczb.

Okno deduplikacji (`OKNO_DEDUPLIKACJI_MS`, 2 min) obejmuje **wyłącznie
potwierdzenia obecności**: rodzic, który kilka razy przełącza „obecny →
nieobecny → obecny”, nie generuje serii alertów. Nieobecność okna nie słucha —
to decyzja operacyjna, a jej tag (`nieobecnosc-{zawodnikId}-{data}`) i tak
zastępuje poprzedni komunikat. Bez tego wyjątku poprawka „obecny” →
„nieobecny” w kilka sekund po pierwszym kliknięciu ginęła w oknie: kadra
zostawała z alertem o obecności i ciszą o tym, że dziecka nie będzie.

Warstwa odbiorców dla rodzica: `rodziceDruzyny(druzynaId, wykluczUserId?)`
(`lib/powiadomienia-wysylka.ts`) — `service_role` czyta `zawodnicy` drużyny,
potem `zawodnik_opiekunowie` i zwraca `user_id` opiekunów z deduplikacją
(`Set`), więc rodzic dwójki dzieci w jednym roczniku dostaje **jedno**
powiadomienie na wydarzenie. Błąd odczytu jest logowany, trafia do Sentry
i kończy się pustą tablicą — tak samo jak `kadraDruzyny()` funkcja nie rzuca,
bo push jest funkcją poboczną zapisu. Drugi argument to wykonawca akcji
(trener, który sam jest rodzicem w tej drużynie) — nie dostaje alertu
o własnym kliknięciu. Konto demo nie ma subskrypcji (przełącznik push
zablokowany), więc push do niego i tak nie trafi.

Od Sprintu B (2026-12-31) wołają ją cztery miejsca:

| Kto woła | Treść | Tag |
| --- | --- | --- |
| `odwolajWydarzenie()` (`app/(app)/kalendarz/actions.ts`) | `trescOdwolania()` — typ, data, godzina, powód | `tagOdwolania(treningId)` |
| `przywrocWydarzenie()` (tamże) | `trescPrzywrocenia()` | `tagOdwolania(treningId)` — ten sam tag zastępuje alert o odwołaniu |
| `aktualizujTrening()` (`app/(app)/kalendarz/[id]/edytuj/actions.ts`) | `trescZmianyPlanu()` albo `trescZmianySerii()` — tylko gdy `czyIstotnaZmianaPlanu()` (data, godzina, miejsce) | `tagZmianyPlanu(id)` / `tagZmianySerii(cyklId)` |
| `wyslijPrzypomnienia()` (`lib/przypomnienia.ts`, cron `/api/cron/przypomnienia`) | `trescPrzypomnienia()` — dzień przed zajęciami | `tagPrzypomnienia(treningId)` |

Pierwsze trzy idą w `after()`, więc trener dostaje odpowiedź od razu; adres
kliknięcia to zawsze `URL_PANELU_RODZICA` (`/rodzic`). Przypomnienie (cron)
dodatkowo zawęża listę: `odbiorcyPrzypomnienia()` zostawia tylko rodzica,
który nie ma deklaracji na wszystkie swoje dzieci w jutrzejszym wydarzeniu,
a znacznik `przypomnienie_wyslane_at` pilnuje, żeby ponowne uruchomienie crona
nie zdublowało pusha.

### 4.5 Obecność na treningu

```
/kalendarz/[id]/obecnosc → tapnięcie statusu
  → zapiszJednaObecnosc() → RPC zapisz_obecnosc(trening_id, [{zawodnik_id,status}])
  → revalidatePath(obecnosc)
```

Batch `zapiszObecnosc(formData)` istnieje dla kompatybilności (np. import),
w UI obecności nieużywany. Statusy UI: `obecny` / `nieobecny`.

Zgłoszenie rodzica wchodzi na tę listę **jako zwykły status** — `ObecnoscForm`
scala dwa źródła w jednym miejscu: najpierw wpis trenera (`obecnosc`), potem
zgłoszenie rodzica (`deklaracje_obecnosci`), na końcu „nieodnotowano”. Wiersz
nie mówi, kto zapisał: to nie jest decyzja do podjęcia, tylko stan, który
trener koryguje tapnięciem. Do tabeli `obecnosc` nic nie trafia automatycznie:
frekwencja liczy potwierdzenia trenera, nie odpowiedzi rodzica.

Rodzic zgłasza wyłącznie „obecny” albo „nieobecny”, więc nie ma osobnej
„deklaracji do rozpatrzenia” ani przycisku kasowania zgłoszenia. Pomyłkę
naprawia się tapnięciem: trener zapisuje własny, nowszy wpis (ostatni zapis
wygrywa), a cofnięcie jego wpisu odsłania z powrotem zgłoszenie rodzica.
Plakietka „od rodzica” z przyciskiem „usuń” została z listy usunięta —
zajmowała drugą linię wiersza i sugerowała wybór, którego nie ma.

Sam **powód** zostaje: gdy rodzic zgłosi nieobecność z powodem, wiersz pokazuje
„Nieobecny · Choroba” (`etykietaPowoduNieobecnosci` w `lib/deklaracje.ts`).
Powód jest informacją, nie decyzją — dlatego nie wraca plakietka „od rodzica”,
a powód znika, gdy ostatni zapis mówi „obecny” (dziecko przyszło, trener
poprawił zgłoszenie). Wcześniej drugą linię wiersza zajmowała plakietka
„od rodzica · Choroba”; po jej usunięciu trener widział samo „Nieobecny”
i nie wiedział, czy dziecko jest chore, czy wyjechało.

**Synchronizacja w obie strony bez przeładowania:** obie strony mają
`AutoOdswiez` — automat co 20 s (w ukrytej karcie stoi, nadrabia po powrocie,
`focus` i `online`) oraz przycisk „Odśwież”. `router.refresh()` wymienia dane
RSC, a `ObecnoscForm` porównuje sygnaturę wierszy (`id:status:zródło:czas`)
i podmienia stan tylko tam, gdzie nic nie jest w trakcie zapisu (`wToku`) —
dzięki temu odpowiedź na tapnięcie nie mruga z powrotem do starej wartości,
a deklaracja rodzica (albo odhaczenie drugiego trenera) pojawia się sama.
`revalidatePath` po zapisie nadal jest potrzebny, ale działa tylko u tego,
kto kliknął — dlatego automat jest po obu stronach.

### 4.6 Dodanie serii treningów

```
/kalendarz/nowy → dodajTrening()
  → Zod (data, godzina, typ, cykl, data_do)
  → wyliczenie dat (co 7 / co 14 dni, 2–52 wystąpienia)
  → sprawdzKolizje() na wszystkich terminach
  → INSERT wielu wierszy z jednym cykl_id
  → redirect /kalendarz?toast=wydarzenie_dodane&typ=<typ>
```

### 4.7 Demo

`/demo` → `loginAsDemo()` → `ensureDemoSeeded()` (konto demo + fikcyjna drużyna)
→ magic link generowany `service_role` → `verifyOtp` → cookie aktywnej drużyny
→ `/dashboard`. Cron `0 4 * * *` woła `/api/cron/reset-demo` i odtwarza dane.
Konto demo nie może włączyć pusha ani usunąć konta.

## 5. Nawigacja w UI

| Miejsce | Zawartość |
| --- | --- |
| Sidebar trenera (`BottomNav`, od `md`) | GŁÓWNE: Pulpit, Kadra · TRENING: Kalendarz, Sezon, Statystyki · KONTO: Klub (tylko kierownik, `pokazKlub`), Drużyny, Ustawienia |
| Dolna nawigacja trenera (`< md`) | Szklana kapsuła („liquid / frosted glass pill”): `inset-x-3 mx-auto max-w-md`, dół na `bottom-[var(--nav-bottom)]` (`max(0px, calc(var(--safe-bottom) - 0.75rem))` — 12 px w głąb strefy bezpiecznej, na iPhonie 22 px od krawędzi, na Androidzie przy samej krawędzi), 62 px wysokości (`p-1.5` + 48 px celu + 1 px ramki), klasa `.nav-glass-pill` z `app/globals.css` (krycie `--nav-glass-bg` 48% ciemny / 60% jasny, jedno `backdrop-filter: blur(20px) saturate(180%)`, przebłysk `linear-gradient` z `--nav-glass-sheen` u góry, refleksy inset, krawędź i cień; fallback 96% przy `@supports not (backdrop-filter)` i `prefers-reduced-transparency`) z 5 pozycjami: cztery linki (Pulpit, Kadra, Kalendarz, Statystyki) i przycisk „Więcej” (`aria-haspopup="dialog"`, `aria-controls="mobile-more-sheet"`); każda pozycja min. 48 px, ikona 18 px, podpis 12 px z krótką nazwą (`Pulpit`, `Kadra`, `Plan`, `Dane`, `Więcej`), pełna w `aria-label`; aktywna pozycja dostaje tonalną pigułkę `.nav-glass-active` obejmującą razem ikonę i podpis (bez drugiego rozmycia), `aria-label="Nawigacja (dolna)"` i `aria-current="page"`; `<main>` rezerwuje `8.5rem + var(--safe-bottom)`, a FAB-y stoją `4.5rem + var(--safe-bottom)` od dołu |
| Arkusz „Więcej” (`< md`) | Arkusz w dwóch warstwach portalu do `document.body`: tło `fixed inset-0 z-[55]` (nad kapsułą `z-40`) i panel `pointer-events-none fixed inset-x-0 bottom-[calc(var(--nav-bottom)+4.75rem)] z-[70]` z kartą `pointer-events-auto` (nad tłem i nad modalami `z-[60]`, pod dialogami `z-[100]`) — stoi NAD kapsułą, a nie na krawędzi ekranu, więc ostatnia pozycja „Ustawienia” nie jest przycięta; wysokość ogranicza `max-h-[85dvh]`, lista przewija się wewnątrz (`overflow-y-auto overscroll-contain`, `pb-[calc(1rem_+_var(--safe-bottom))]`), `role="dialog"` + `aria-modal="true"`; pozycje Sezon / Drużyny / Klub (tylko kierownik — `pozycjeArkuszaWiecej(pokazKlub)`) / Ustawienia jako linki (min. 56 px), `pendingHref` ustawiany dopiero w `onClick` (bez `preventDefault()`), podpis pod tytułem składa się z widocznych pozycji, zamykanie „×”, tłem, Escape, gestem Back Androida i automatycznie po zmianie ścieżki (a przy tapnięciu bieżącej trasy — ręcznie w `onClick`). Otwartość jest przypięta do ścieżki (`otwarteNaSciezce === sciezka`), a `useEffect` na `sciezka` kasuje nieaktualny znacznik jawnym `null` — bez tego powrót na trasę, na której arkusz był otwarty („Więcej → Sezon → Pulpit/Kadra/Plan/Dane”), otwierał menu ponownie razem z wpisem historii i fokusem na „×”; dodatkowo kapsuła dostaje przez `zamknijArkuszRef` funkcję `zamknijStan` i woła ją w `onPointerDown` każdej głównej zakładki (Pulpit, Kadra, Plan, Dane), więc wybór zakładki jawnie domyka arkusz, zamiast liczyć tylko na zmianę trasy. Zdarzenia z portalu bąbelkują po drzewie Reacta przez `<nav>`, dlatego `kapsula.ts` odcina je bramką `zdarzenieZKapsuly()` (`pojemnik.contains(target)`) — bez niej tapnięcie pozycji arkusza było przepinane na najbliższą zakładkę kapsuły; `PozycjaWiecej.tsx`, `MobilnaNawigacjaAndroid.tsx`, `MobilnaNawigacjaIos.tsx`, `kapsula.ts` |
| Nagłówek trenera (`PageHeader` + `TopBar`) | logo drużyny, tytuł ekranu, przełącznik drużyny, „Zarządzaj drużynami” |
| Panel rodzica (od `md`) | pigułki Panel / Kalendarz / Ustawienia + opcjonalny „Panel trenera” (bez wylogowania — to jest w Ustawieniach) |
| Dolna nawigacja rodzica (`< md`) | Panel / Kalendarz / Ustawienia — ta sama szklana kapsuła `.nav-glass-pill` 1:1 co pasek trenera (`inset-x-3 mx-auto max-w-md`, `bottom-[var(--nav-bottom)]`, `p-1.5`, 62 px wysokości) w siatce `grid-cols-3`; aktywna pozycja dostaje tonalną pigułkę `.nav-glass-active` na całą zakładkę (ikona + podpis) i `aria-current="page"`; `<main>` rezerwuje `5rem + var(--safe-bottom)` |
| FAB-y | `NewEventFAB` (desktop na pulpicie), `NewPlayerFAB` (kadra), `NewTeamFAB` (drużyny) |

## Nowe trasy i zmiany (2027-01)

| Trasa | Kto | Co robi |
| --- | --- | --- |
| `/klub?tab=obiekty` (i `&druzyna=<uuid>`) | kierownik (`admin`/właściciel); trener bez roli kierownika i rodzic są przekierowywani jak dotąd | baza adresów boisk zarządzanych drużyn: filtr „Wszystkie zarządzane” / konkretna drużyna, lista (domowy na górze, potem alfabetycznie) z kropką i nazwą drużyny, formularz dodawania z checkboxami drużyn (jedna nazwa → wiele drużyn, duplikaty `23505` pomijane z podsumowaniem), edycja i usuwanie w obrębie drużyny obiektu (historyczne treningi zachowują `miejsce`), wpisy `create_obiekt`/`update_obiekt`/`delete_obiekt` w dzienniku zmian. Osobna podstrona `/druzyny/[id]/obiekty` i link w `/druzyny/[id]/edytuj` zostały usunięte |
| `/kalendarz/nowy`, `/kalendarz/[id]/edytuj` | kadra | pole „Miejsce” / „Miejsce rozgrywki” to combobox `PoleMiejsca` (bez natywnego `<datalist>`): własny tekst albo obiekt z bazy (`obiekt_id` + kanoniczna nazwa w `miejsce`), ręczna edycja tekstu zeruje `obiekt_id`; link „Zarządzaj obiektami →” tylko dla kierownika drużyny i prowadzi do `/klub?tab=obiekty&druzyna=<druzyna_id>` |
| `/rodzic` (desktop `≥ lg`) | rodzic | układ 2-kolumnowy `lg:grid-cols-[340px_minmax(0,1fr)]` (dziecko + karta ogłoszeń po lewej `lg:sticky lg:top-6`, najbliższe wydarzenia po prawej), powitanie `Cześć, [Imię]!` z `user_metadata.imie` (fallback `Cześć!`), lżejsze cienie kart, ikona kalendarza przy roczniku |
| Ogłoszenia (rodzic i kadra) | rodzic, trener, kierownik | `OgloszeniaRodzica` ma dwa warianty: `karta` na desktopie (2 najnowsze wpisy w lewej kolumnie `/rodzic`, reszta pod „Wszystkie (N)”) i `pasek` na telefonie (jeden wiersz z najnowszym ogłoszeniem, klikalny w arkusz dolny `ArkuszDolny` z pełną listą). `OgloszeniaKadry` na `/dashboard` to JEDEN zwarty wiersz o stałej wysokości, stojący POD kartą „Dziś” (mobile: między sekcją `Dziś` a kolejnymi dniami; desktop: pod `KartaDzisiaj`, przed „Nadchodzącymi”) — nigdy nad powitaniem `Cześć, Adam`; 0 aktywnych ogłoszeń = komponent nie renderuje nic, 1 = megafon + tytuł + `Drużyna · Ważne do 08.01`, 2+ = tytuł najnowszego (`created_at` malejąco) + pigułka `+N` i `Łącznie N aktywne · dotknij, aby zarządzać` (model liczy `pasekOgloszenKadry()` w `lib/ogloszenia.ts`). Cały wiersz jest jednym przyciskiem (`min-h-[44px]`, `aria-label` np. „3 aktywne ogłoszenia — zarządzaj”, sama strzałka po prawej — bez pigułki „Zarządzaj”) i otwiera arkusz z pełną listą (liczniki „Wyświetlone: X / Y rodziców”, „Kopiuj na WhatsApp”, „Usuń”) oraz formularzem (treść max 280 znaków, „Ważne do”, przełącznik „Komu: jedna drużyna / wszystkie moje drużyny” przy >1 drużynie, „Wyślij push”); po publikacji zostaje karta „Opublikowane” z „Kopiuj na WhatsApp”. Brak szablonów 1-klik. Stan „nowe” żyje tylko w `localStorage` przeglądarki (`lib/ogloszenia-przeczytane.ts`), licznik „wyświetlone” pochodzi z `panel_odczyty.rodzic_panel_at` ≥ `created_at` (`lib/ogloszenia-odbiorcy.ts`, `service_role`) — baza nie ma tabeli odczytów ogłoszeń |
| `/rodzic/kalendarz` | rodzic | „Opcja C”: belka miesiąca z licznikiem `X wydarzeń` (rozwija podsumowanie Treningi/Mecze/Sparingi/Turnieje, `grid-cols-2 sm:grid-cols-4`), kompaktowy przycisk `Dziś`, siatka `SiatkaMiesiaca`, pod nią wyłącznie klikalne pigułki filtra dziecka (gdy >1 dziecko lub >1 drużyna), stały panel wybranego dnia po prawej (`lg:sticky lg:top-6`) z `ObecnoscSzybka` dla zajęć, które się jeszcze nie zaczęły; na `< lg` ten sam dzień otwiera modal (portal). Usunięte: pasek statystyk nad dniami tygodnia, legenda „okres wolny”/„święto”, osobna karta „Przerwy i dni wolne” (zastąpiona jednym banerem w panelu dnia) |
| Nagłówek `(rodzic)` | rodzic | `RodzicNawigacjaGorna` — aktywna zakładka w pigułce (`bg-ok-pill-bg text-ok-strong` + `aria-current="page"`); nagłówek i `<main>` w jednym kontenerze `max-w-6xl`, dzięki czemu logo i herb wyrównują się do kolumn treści |
