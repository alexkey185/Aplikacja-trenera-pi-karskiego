# Audyt funkcjonalny — 25.12.2026 (stan: `f9af82a`)

> **Zakres: wyłącznie funkcje** — co użytkownik może zrobić, czego nie może i co
> z tego wynika dla trenera, kierownika i rodzica. Bez oceny kodu, wydajności,
> bezpieczeństwa i testów; te obszary mają własne dokumenty
> ([07](dokumentacja/07-testy-i-jakosc.md), [09](dokumentacja/09-znane-rozbieznosci.md)).
> Mapa tras: [04](dokumentacja/04-trasy-i-funkcje.md), model danych:
> [03](dokumentacja/03-model-danych.md).

Waga ustaleń: **P0** = utrudnia codzienną pracę albo psuje zaufanie,
**P1** = brakujące narzędzie, które użytkownik i tak obchodzi ręcznie,
**P2** = porządki i niedomknięte decyzje produktowe.

---

## 1. Jak powstał ten audyt

Sprawdzone bezpośrednio w repo (commit `f9af82a`):

- mapa tras i funkcji (`docs/dokumentacja/04-trasy-i-funkcje.md`), model danych
  (`03`), znane rozbieżności (`09`),
- kod tras `app/(app)/**`, `app/(rodzic)/**`, `app/api/**`, `app/auth/**`,
- biblioteki funkcjonalne `lib/*` (deklaracje, powiadomienia, obecność offline,
  klub, kolizje, zaproszenia, schematy Zod), `components/nawigacja/*`,
  `public/sw.js`, `public/manifest.json`,
- kto faktycznie dostaje push (`lib/powiadomienia-wysylka.ts`), jakie crony
  istnieją (`app/api/cron/*`, `vercel.json`), jakie pola ma wydarzenie
  (`treningi`), gdzie są wejścia do `/klub` i `/profil`.

**Nie sprawdzono** (brak dostępu w tym środowisku): ręcznych testów na telefonie,
żywej bazy (zawartości i RLS w praktyce), paneli Vercel / Supabase / Resend,
działania pusha na prawdziwym urządzeniu.

---

## 2. Co aplikacja robi dziś

| Obszar | Trasy | Co daje | Kto |
| --- | --- | --- | --- |
| **Pulpit** | `/dashboard` | okno 7 dni na desktopie (wyśrodkowane na dziś) / tydzień od dziś na telefonie, karta „Dzisiaj”, pigułka frekwencji łącząca deklaracje i wpisy trenera, „do sprawdzenia”, „Nadchodzące”, skróty, FAB „Nowe wydarzenie” (desktop) | trener |
| **Kadra** | `/kadra`, `/zawodnicy/{nowy,[id],[id]/edytuj,import}` | lista z sortowaniem (frekwencja / rocznik / alfabet), wyszukiwarka, karta zawodnika (frekwencja, historia, opiekunowie, zaproszenia), import CSV/TSV (wklejka albo plik), pasek „kto ma konto rodzica” | trener |
| **Kalendarz** | `/kalendarz`, `/kalendarz/nowy`, `/[id]/edytuj`, `/[id]/obecnosc`, `/okresy-wolne` | miesiąc z filtrem drużyn, panel dnia, serie co 7 / 14 dni (do 52), blokada „1 drużyna = 1 godzina”, okresy wolne dla wszystkich albo wybranych drużyn, obecność tap-to-save z cofaniem, **kolejka offline**, auto-odświeżanie co 20 s | trener |
| **Statystyki** | `/statystyki` | 4 presety + konkretny miesiąc, kafle, ranking z brakami, alert „poniżej 70 %”, wykres 6 miesięcy | trener (aktywna drużyna) |
| **Sezon** | `/sezon` | mecze i sparingi z wynikiem kolorowanym z naszej perspektywy, edycja wyniku w miejscu | trener (aktywna drużyna) |
| **Drużyny** | `/druzyny`, `/druzyny/nowa`, `/druzyny/[id]/edytuj` | członkowie i role (kierownik / trener / rodzic), zaproszenia 7-dniowe (na e-mail albo na numer), herb, kolor, usuwanie drużyny (tylko właściciel) | właściciel / kierownik |
| **Klub** | `/klub?tab=…` | przegląd miesięczny, raporty frekwencji i zajęć (CSV + druk/PDF), przekazanie własności, dziennik zmian (audyt) | kierownik (`admin` lub właściciel) |
| **Konto** | `/ustawienia`, `/profil`, `/profil/pomoc` | profil, motyw, push (kadra), wylogowanie, usunięcie konta; `/profil`: zgody RODO, kopia JSON (`/api/export/backup`), logo klubu; `/profil/pomoc`: formularz zgłoszenia | wszyscy zalogowani |
| **Rodzic** | `/rodzic`, `/rodzic/dziecko/[id]`, `/rodzic/kalendarz`, `/rodzic/ustawienia` | dzieci z frekwencją, deklaracja jednym kliknięciem (+ powód przy nieobecności), najbliższe zajęcia (do 5), kalendarz miesiąca (ta sama siatka co trener), historia obecności i deklaracji, kontakt do trenera (`mailto:`), zmiana hasła | rodzic |
| **Publiczne** | `/`, `/demo`, `/zaproszenia/[token]`, `/instalacja`, `/auth/*`, `/prywatnosc`, `/regulamin`, `/offline` | landing, wspólne konto demo z resetem o 04:00 UTC, podgląd i przyjęcie zaproszenia, instrukcja instalacji PWA, logowanie / rejestracja / reset hasła, dokumenty prawne, fallback offline | gość |
| **Integracje** | `app/api/**`, `vercel.json` | push Web (VAPID, TTL 12 h) — **tylko do kadry**, mail zaproszenia (Resend), 2 crony: `reset-demo`, `czyszczenie-zaproszen` | system |

---

## 3. Co jest mocne (nie zgubić przy rozwoju)

1. **Jedna pętla deklaracja → obecność → korekta.** Rodzic klika, kadra dostaje
   push, trener koryguje tapnięciem, rodzic widzi korektę (auto-odświeżanie po
   obu stronach, `AutoOdswiez`). To najtrudniejszy element takich aplikacji i on
   już działa.
2. **Onboarding rodzica trzema kanałami** (mail Resend, WhatsApp z gotową treścią,
   schowek) plus zaproszenie „na numer” z maskowanym numerem. Najczęstszy punkt
   tarcia („jak mam to zainstalować?”) jest rozwiązany w produkcie, nie w mailu.
3. **Offline na obecności** — kolejka w `localStorage`, idempotentne RPC, czyszczenie
   przy wylogowaniu. Realny scenariusz: boisko bez zasięgu.
4. **Spójne wzorce mobile** — kapsuła 5 pozycji (4 linki + „Więcej”), arkusz
   z sekcjami, szklane FAB-y, safe-area, dedykowane warianty Android/iOS.
5. **Moduł Klubu z podziałem na role** (kierownik vs trener, przekazanie własności,
   dziennik zmian) — gotowy fundament pod funkcje rozliczeniowe.
6. **Demówka** z automatycznym resetem i zablokowanym pushem/usuwaniem konta —
   bezpieczne pokazywanie bez ryzyka „zostawionych” danych.

---

## 4. Luki funkcjonalne

### P0 — codzienna praca i zaufanie

#### [F1] Rodzic nie dostaje żadnego powiadomienia

- **Dowód:** push wysyła wyłącznie `powiadomKadreOZgloszeniu()`
  (`lib/powiadomienia-wysylka.ts`, odbiorcy z `kadraDruzyny()`); jedyne wywołanie
  to `app/(rodzic)/rodzic/actions.ts:273`. W `/rodzic/ustawienia` karta push jest
  tylko informacyjna („rodzic nie włącza pusha” — 04 §3).
- **Wpływ:** rodzic musi sam pamiętać o deklaracji i sam sprawdzić, czy plan się
  nie zmienił. Cały ciężar „przypilnowania” spada na trenera, który dzwoni i pisze.

#### [F2] Brak przypomnień przed wydarzeniem (dla obu stron)

- **Dowód:** w `vercel.json` są tylko dwa crony: `reset-demo` (04:00) i
  `czyszczenie-zaproszen` (04:30) — 08 §2. Brak kodu harmonogramu, brak treści
  przypomnienia w `lib/powiadomienia-tresci.ts` (tylko nieobecność i obecność).
- **Wpływ:** deklaracje spływają w ostatniej chwili; trener gra w „kto dziś
  przyjdzie” do pierwszego gwizdka.

#### [F3] Zmiana albo odwołanie wydarzenia bez informacji i bez stanu „odwołane”

- **Dowód:** akcje `app/(app)/kalendarz/**` robią walidację, kolizje, `log_audit` i
  `revalidatePath` — nigdzie nie wołają `wyslijPush`. `treningi.typ` ma wartości
  `trening|mecz|sparing|turniej` (03 §2), nie ma „odwołane”; jedyną opcją jest
  usunięcie wiersza.
- **Wpływ:** zmiana godziny albo miejsce meczu nie dociera do rodziców; usunięty
  trening po prostu znika z kalendarza rodzica, bez śladu i bez wyjaśnienia.

#### [F4] Notatki wydarzenia są niewidoczne dla rodzica

- **Dowód:** `treningi.notatki` istnieje i jest edytowalne (`lib/schemas.ts:141`),
  ale w `app/(rodzic)/**` nie ma ani jednego odwołania do `notatki` (grep pusty).
- **Wpływ:** trener nie ma kanału na „weźcie korki”, „zbiórka 15 min wcześniej”,
  „gramy na sztucznym” — choć pole już jest w bazie i w formularzu.

#### [F5] Brak kanału ogłoszeń do całej drużyny

- **Dowód:** model danych (03) nie ma tabeli wiadomości/ogłoszeń; jedyny kontakt
  to `mailto:` trenera w karcie dziecka i ręczne WhatsAppy z karty zawodnika.
- **Wpływ:** „w sobotę jedziemy autokarem, zbiórka 7:15” trzeba wysłać osobno do
  kilkunastu osób albo założyć grupę poza aplikacją — i wtedy aplikacja przestaje
  być źródłem prawdy o planie.

### P1 — brakujące narzędzia, które użytkownik obchodzi ręcznie

#### [F6] Trener nie ma żadnego eksportu — raporty ma tylko kierownik w Klubie

- **Dowód:** `/api/klub/raport` i `/klub?tab=raporty` wymagają roli `admin`
  (`app/(app)/klub/page.tsx:44-50`), a w `/statystyki` i
  `/kalendarz/[id]/obecnosc` nie ma przycisku eksportu/druku.
- **Wpływ:** trener, który nie jest kierownikiem, nie wydrukuje listy obecności na
  zebranie ani nie wyśle frekwencji rocznika — przepisuje liczby z ekranu.

#### [F7] `/profil` nie ma wejścia w nawigacji — a tam siedzą zgody RODO i kopia JSON

- **Dowód:** `NAV_GROUPS` (`components/nawigacja/dane.ts`) ma tylko Klub / Drużyny /
  Ustawienia; karta użytkownika w pasku bocznym prowadzi do `/ustawienia`
  (`components/BottomNav.tsx:108`); jedyne linki do `/profil` to `/profil/pomoc`,
  `/auth/error` i `/auth/update-password`. Sekcje „Zgody i dokumenty” i „Kopia
  zapasowa JSON” (`app/(app)/profil/page.tsx:198,257`) są tylko tam.
- **Wpływ:** użytkownik nie znajdzie z UI swoich zgód RODO ani eksportu danych
  (a to obowiązek informacyjny z polityki prywatności). Ekran jest „osierocony”.

#### [F8] Moduł Klubu na telefonie jest trudno dostępny i nie widać w nim, gdzie jesteś

- **Dowód:** `WIECEJ_POZYCJE` = Sezon, Drużyny, Ustawienia (`dane.ts:101-105`);
  kapsuła ma 4 linki + „Więcej”. Wejścia do `/klub` na telefonie: link na
  `/druzyny` (`page.tsx:18,64`) i karta `md:hidden` w `/ustawienia` (`page.tsx:56-71`).
  `ALIASY_SEKCJI` (`lib/nawigacja.ts:23-26`) nie zna `/klub`, więc na tej trasie
  żadna pozycja kapsuły ani „Więcej” nie jest podświetlona.
- **Wpływ:** kierownik na telefonie nie wróci jednym tapnięciem do Klubu i nie ma
  poczucia, w której sekcji jest — a to moduł, który dopiero co dostał raporty.

#### [F9] Brak listy „kto jeszcze nie odpowiedział”

- **Dowód:** pigułka na pulpicie pokazuje tylko liczbę szarych segmentów
  (`scalFrekwencje`, 04 §2.1); nie ma trasy ani widoku z nazwiskami zawodników,
  których rodzic się nie odezwał (ani z listą rodziców bez konta w kontekście
  wydarzenia — pasek `KontaRodzicow` mówi tylko globalnie).
- **Wpływ:** trener widzi „5 nie odpowiedziało” i musi zgadnąć kto, albo klikać po
  kartach zawodników.

#### [F10] Sezon bez bilansu i bez turniejów

- **Dowód:** `app/(app)/sezon/page.tsx:24` pobiera `.in('typ', ['mecz', 'sparing'])`
  dla aktywnej drużyny; `SezonClient` grupuje miesiące i koloruje wynik, nie liczy
  W/R/P ani bilansu bramek. `turniej` (typ istniejący w `treningi`) nie pojawia się
  w Sezonie wcale.
- **Wpływ:** trener nie widzi „6 zwycięstw – 2 remisy – 1 porażka”, nie ma
  zestawienia z przeciwnikiem, a turnieje wpisane w kalendarzu nie mają gdzie
  pokazać wyniku.

#### [F11] Statystyki mierzą tylko frekwencję i tylko zbiorczo

- **Dowód:** RPC `get_statystyki_druzyny` zwraca `stats`, `ranking`, `miesiace`
  (03 §6); strona liczy `liczbaDoPoprawy` (< 70 %) i „najlepszy miesiąc”
  (`app/(app)/statystyki/page.tsx:113-118`). Brak trendu pojedynczego zawodnika,
  brak porównania z średnią drużyny, brak informacji o aktywności rodziców.
- **Wpływ:** nie ma czym poprzeć rozmowy z rodzicem („od trzech tygodni spada”),
  poza jednym procentem z rankingu.

### P2 — porządki i niedomknięte decyzje produktowe

#### [F12] Wydarzenie nie ma godziny końca ani czasu zbiórki

- **Dowód:** `treningi` ma tylko `godzina text` (`HH:MM`, 03 §2); brak kolumn
  `*_do`, `czas_trwania`, `zbiorka` (grep pusty).
- **Wpływ:** w kalendarzu i u rodzica widać tylko start („18:00”), rodzic nie wie,
  kiedy odebrać dziecko, a trener nie zaplanuje zbiórki przed wyjazdem.

#### [F13] Baza zna 4 statusy obecności, UI pokazuje 2

- **Dowód:** `obecnosc.status` ma CHECK na `obecny|nieobecny|spozniony|usprawiedliwiony`,
  a `lib/statusy-obecnosci.ts` sprowadza je do dwóch stanów; UI obecności oferuje
  tylko „Obecny” / „Nieobecny” (04 §4.5).
- **Wpływ:** nie da się odróżnić choroby (powód od rodzica) od nieobecności bez
  powodu w statystykach drużyny; „spóźniony” nie istnieje w praktyce.

#### [F14] Kolizje sprawdzane tylko w obrębie jednej drużyny

- **Dowód:** `sprawdzKolizje()` filtruje po `druzyna_id`
  (`lib/kolizje-wydarzen-serwer.ts:34-41`); reguła „1 drużyna = 1 godzina” jest
  świadoma (04 §2.4), ale nie ma ostrzeżenia „masz wtedy inną drużynę”.
- **Wpływ:** trener prowadzący dwa roczniki zaplanuje dwa wydarzenia na tę samą
  godzinę bez żadnego sygnału — dowie się na boisku.

#### [F15] Różny zakres drużyn na ekranach

- **Dowód:** Pulpit i Kalendarz pokazują wydarzenia **wszystkich** drużyn (z
  filtrem/podpisem), Statystyki i Sezon — wyłącznie **aktywnej** (04 §2.1, 2.5, 2.6).
- **Wpływ:** trener z dwiema drużynami czyta „frekwencja miesiąca” i „Sezon” jak
  dane całości; w Statystykach nie ma nawet podpisu, że to jedna drużyna.

#### [F16] `/ustawienia` i `/profil` to częściowo ten sam ekran w dwóch miejscach

- **Dowód:** oba mają profil, wylogowanie i usunięcie konta; 04 §2.8 nazywa
  duplikację „świadomą”. Część pól (`motyw`, `push`) jest tylko w Ustawieniach,
  a `zgody` i `backup` — tylko w Profilu (logo klubu jest w obu miejscach i jeszcze
  w `/druzyny/[id]/edytuj`).
- **Wpływ:** użytkownik nie wie, gdzie czego szukać; do tego `/profil` jest
  nieosiągalny z nawigacji (F7).

#### [F17] Import kadry bez operacji masowych i bez zdjęć

- **Dowód:** `app/(app)/zawodnicy/import/ImportForm.tsx` przyjmuje wklejony
  CSV/TSV **albo** plik (`type="file"`), limit 200 wierszy — czyli import jest OK.
  Brakuje natomiast masowej edycji (rocznik/pozycja dla całej kadry) i zdjęć
  zawodników (karta pokazuje numer albo inicjały).
- **Wpływ:** mniejszy — zmiany zbiorcze (np. awans rocznika) robi się zawodnik po
  zawodniku, a brak zdjęć utrudnia sędziemu weryfikację składu.

#### [F18] Mapa funkcji (04) nie opisuje modułu Klubu

- **Dowód:** `Select-String '/klub' docs/dokumentacja/04-trasy-i-funkcje.md` nie
  zwraca nic, choć moduł istnieje od commita `c207068`.
- **Wpływ:** dokument, który jest źródłem prawdy o trasach, jest nieaktualny dla
  najnowszej funkcji — nowa osoba (i kolejny audyt) go nie znajdzie.

---

## 5. Propozycje rozwoju

Koszt: **S** ≈ do 1 dnia, **M** ≈ 2–5 dni, **L** ≈ 1–2 tygodnie (bez testów E2E,
z nimi więcej). Każda pozycja jest funkcją, nie refaktorem — nie zawiera oceny kodu.

### Etap 1 — „domknąć pętlę komunikacji” (największy zwrot)

#### [R1] Przypomnienie o deklaracji (push do rodzica)

- **Zamyka:** F1, F2.
- **Zakres minimalny:** włączenie `PushToggle` w `/rodzic/ustawienia` (subskrypcja
  per konto już jest w `push_subscriptions` z RLS „własne wiersze”); nowy cron
  `/api/cron/przypomnienia-deklaracji` (np. codziennie 16:00 UTC); reguła: dla
  wydarzeń jutro i pojutrze, gdzie rodzic nie złożył deklaracji → push
  „Jutro 18:00 trening — potwierdź obecność Kuby”; tag `przypomnienie-{treningId}`,
  brak wysyłki dla kont demo.
- **Koszt:** M.
- **Zależności/ryzyko:** na iPhone push działa **tylko** w zainstalowanej PWA
  (karta instalacji już jest w panelu rodzica — to jest warunek konieczny);
  `vercel.json` + `CRON_SECRET` są gotowe; treść musi zostać w limicie 4 KB.

#### [R2] „Odwołane” zamiast usuwania + push o zmianie planu

- **Zamyka:** F3.
- **Zakres minimalny:** kolumna `status` (albo nowa wartość `typ = 'odwolane'`) na
  `treningi` + akcja „Odwołaj” zamiast „Usuń” w `PanelDnia` i formularzu edycji;
  przekreślona karta w kalendarzu trenera i rodzica; push do kadry i rodziców
  drużyny przy odwołaniu **oraz** przy zmianie godziny/miejsca (tylko pola, które
  rodzic widzi: `data`, `godzina`, `miejsce`).
- **Koszt:** M.
- **Zależności/ryzyko:** decyzja, czy odwołane wydarzenie liczy się do frekwencji
  i statystyk (proponuję: nie liczy się i znika z „do sprawdzenia”); migracja +
  `types:db`; treść pusha jak w R1.

#### [R3] Notatki wydarzenia widoczne dla rodzica

- **Zamyka:** F4.
- **Zakres minimalny:** sekcja „Informacje dla rodziców” w karcie wydarzenia u
  rodzica (`/rodzic`, `/rodzic/kalendarz`, `/rodzic/dziecko/[id]`) czytająca
  `treningi.notatki`; w formularzu trenera zmiana etykiety na „Notatka (widoczna
  dla rodziców)” i placeholder z przykładem.
- **Koszt:** S.
- **Zależności/ryzyko:** trzeba ustalić, czy trener chce rozdzielić „notatkę
  własną” od „informacji dla rodziców” — jeśli tak, to dodatkowa kolumna
  (`notatki_rodzic`) zamiast pokazywania istniejącej.

#### [R4] Ogłoszenia drużyny (tablica + push)

- **Zamyka:** F5.
- **Zakres minimalny:** tabela `ogloszenia` (`druzyna_id`, `autor_id`, `tresc`,
  `created_at`, `pinned` bool) z RLS „kadra CRUD, rodzic SELECT”; wejście: sekcja
  na pulpicie trenera i karta na `/rodzic`; push do rodziców i kadry z tagiem
  `ogloszenie-{id}` (jedno ogłoszenie = jedno powiadomienie); limit znaków.
- **Koszt:** M–L.
- **Zależności/ryzyko:** nadużywanie kanału (kilka ogłoszeń dziennie) — warto
  dopisać „cooldown” jak przy deklaracjach; rodzic musi mieć włączony push (R1);
  treść ogłoszenia to dane osobowe w powiadomieniu — nie wpisywać nazwisk dzieci
  w tytule.

### Etap 2 — „trener przestaje liczyć w Excelu”

#### [R5] Lista „kto nie odpowiedział” + monit WhatsAppem

- **Zamyka:** F9.
- **Zakres minimalny:** z pigułki frekwencji na pulpicie i z nagłówka obecności
  link „Kto nie odpowiedział (5)” → lista zawodników bez deklaracji z dwoma
  akcjami: „Wyślij WhatsApp” (numer z `zawodnicy.kontakt_rodzica`, wzór
  `lib/whatsapp.ts` już istnieje) i „Zadzwoń” (`tel:`); bez zmian w bazie.
- **Koszt:** S–M.
- **Zależności/ryzyko:** brak numeru w karcie = akcja nieaktywna (wzorzec już jest
  w `OpiekunowieManager`); lista pokazuje dane osobowe tylko kadrze — RLS bez zmian.

#### [R6] Eksport dla trenera: CSV obecności i PDF listy obecności

- **Zamyka:** F6.
- **Zakres minimalny:** przycisk „Eksport CSV” i „Drukuj listę” na
  `/kalendarz/[id]/obecnosc` (wzorzec: `app/api/klub/raport/route.ts` + `app/klub/raport-druk`)
  oraz „Eksport CSV” w `/statystyki` (ranking i frekwencja z bieżącego zakresu).
- **Koszt:** S–M.
- **Zależności/ryzyko:** raport trenera nie może zawierać danych z innych drużyn
  ani pól, których trener nie widzi (te same kolumny co na ekranie); rate limit
  jak w `/api/klub/raport`.

#### [R7] Bilans sezonu i turnieje

- **Zamyka:** F10.
- **Zakres minimalny:** nagłówek `/sezon` z bilansem (W–R–P, bramki `x:y`, procent
  wygranych) liczonym z już pobieranych wierszy; uwzględnienie `typ = 'turniej'`
  (wpis wyniku analogiczny do meczu); filtr typu (mecz / sparing / turniej).
- **Koszt:** S–M.
- **Zależności/ryzyko:** dla sparingu bilans warto pokazać osobno (inaczej „6-0-0”
  z samych sparingów wygląda jak sukces); bez zmian w bazie.

#### [R8] Statystyki zawodnika: trend i ostatnie nieobecności

- **Zamyka:** F11.
- **Zakres minimalny:** w karcie zawodnika sekcja „Frekwencja w czasie” (6 miesięcy,
  ten sam format co wykres drużyny) + „Ostatnie nieobecności” (z powodem, jeśli
  rodzic podał) + porównanie do średniej drużyny; dane z nowego RPC
  `get_frekwencja_zawodnika(p_zawodnik_id, p_miesiace)` (wzór:
  `get_statystyki_druzyny`).
- **Koszt:** M.
- **Zależności/ryzyko:** migracja + `check:rpc`; rodzic widzi tylko własne dziecko
  (RLS `players_select_parent` już to pokrywa); wykres w karcie musi zmieścić się
  w 360 px (tests/11 pilnuje szerokości).

#### [R9] Godzina końca i czas zbiórki wydarzenia

- **Zamyka:** F12.
- **Zakres minimalny:** kolumny `godzina_do text NULL` i `zbiorka text NULL` na
  `treningi`; walidacja `godzina_do > godzina` w Zod; format „18:00–19:30” w
  kalendarzu, na pulpicie, w panelu dnia i u rodzica; zbiórka tylko dla
  `mecz|sparing|turniej`.
- **Koszt:** M.
- **Zależności/ryzyko:** migracja + `types:db`; istniejące wydarzenia bez
  `godzina_do` zostają z samym startem (brak backfillu); uwaga na kolizje —
  obecna reguła porównuje tylko start, więc „18:00–19:30” i „19:00” nadal nie
  kolidują (do decyzji, czy to zmienić).

### Etap 3 — „Klub, role i rzeczy, za które kluby płacą”

#### [R10] Klub w arkuszu „Więcej” + podświetlenie na `/klub`

- **Zamyka:** F8.
- **Zakres minimalny:** `WIECEJ_POZYCJE` (albo nowa lista „dla kierownika”) z
  pozycją `ITEMS.klub`, filtrowaną flagą, którą `BottomNav` już dostaje (`pokazKlub`);
  wpis `'/klub'` w `ALIASY_SEKCJI` w `lib/nawigacja.ts` i test w
  `lib/nawigacja.test.ts`; usunięcie podwójnej furtki z `/ustawienia` (zostaje
  ta w `/druzyny`).
- **Koszt:** S (najtańsza poprawka z całej listy).
- **Zależności/ryzyko:** pozycja widoczna tylko dla kierowników — trzeba to
  sprawdzić testem `lib/arkusz-wiecej.test.ts` (wzór już jest).

#### [R11] Składki / rozliczenia drużyny

- **Zamyka:** brak funkcji, którą kluby zwykle prowadzą w arkuszu.
- **Zakres minimalny:** tabela `skladki` (`druzyna_id`, `zawodnik_id`, `okres`,
  `kwota`, `status: oczekuje|oplacona`, `data_oplaty`, `notatka`); widok w module
  Klubu: lista „kto nie zapłacił” na miesiąc, suma wpłat, eksport CSV; bez płatności
  online w pierwszej wersji.
- **Koszt:** L.
- **Zależności/ryzyko:** decyzja produktowa (ręczne odhaczanie vs integracja
  płatności — online to zupełnie inny zakres, RODO i koszty); RLS jak `okresy_wolne`
  (kadra CRUD, rodzic widzi tylko własne dziecko); podłączenie do raportów klubu.

#### [R12] Rozdzielenie „usprawiedliwiony” od „nieobecny”

- **Zamyka:** F13.
- **Zakres minimalny:** trzeci przycisk w obecności („Usprawiedliwiony”) +
  decyzja, czy wchodzi do procentu frekwencji; mapowanie w
  `lib/statusy-obecnosci.ts` rozszerzone o trzeci stan; przeniesienie powodu
  z `deklaracje_obecnosci` na kartę obecności (już trafia jako dopisek).
- **Koszt:** S–M.
- **Zależności/ryzyko:** zmiana definicji procentu frekwencji wpływa na ranking i
  raporty klubu — historyczne dane trzeba przeliczyć świadomie (albo zostawić
  stare wskaźniki i dodać nowy).

#### [R13] Ostrzeżenie o nakładce między drużynami trenera

- **Zamyka:** F14.
- **Zakres minimalny:** przy zapisie wydarzenia sprawdzać (miękko, tylko ostrzeżenie)
  inne drużyny użytkownika w tym samym dniu i godzinie i pokazać „Masz wtedy
  trening drugiej drużyny” z możliwością zapisu.
- **Koszt:** S.
- **Zależności/ryzyko:** nie blokować — trener bywa na dwóch boisach; komunikat
  musi wskazywać drużynę i wydarzenie.

#### [R14] Podpis zakresu drużyn na Statystykach i w Sezonie

- **Zamyka:** F15.
- **Zakres minimalny:** plakietka „tylko aktywna drużyna: KS Wielopole 2014” w
  nagłówku `/statystyki` i `/sezon` (ten sam wzorzec co „wszystkie drużyny” na
  pulpicie i w kalendarzu).
- **Koszt:** S.
- **Zależności/ryzyko:** brak — czysta zmiana prezentacji.

#### [R15] Jedno miejsce na konto: przeniesienie zgód i kopii JSON do Ustawień

- **Zamyka:** F7, F16.
- **Zakres minimalny:** karta „Dane i zgody” w `/ustawienia` z linkami do
  `/api/export/backup` i sekcji zgód (albo przeniesienie tych sekcji do
  `/ustawienia`), wejście do `/profil` z karty użytkownika w pasku bocznym; docelowo
  `/profil` = alias `/ustawienia`.
- **Koszt:** S.
- **Zależności/ryzyko:** migracja dla użytkowników z zakładką w ulubionych —
  przekierowanie 308, nie usunięcie trasy.

#### [R16] Rodzic w demo (podgląd panelu rodzica)

- **Zamyka:** brak możliwości pokazania wartości produktu rodzicowi bez zakładania konta.
- **Zakres minimalny:** drugie konto demo z rolą `rodzic` (albo przycisk „Zobacz
  jako rodzic” w koncie demo, tylko do odczytu), link na `/demo`; reset w tym samym
  cronie co dziś.
- **Koszt:** S–M.
- **Zależności/ryzyko:** konto demo ma blokady push/usuwania (`lib/demo-guard.ts`) —
  trzeba je zachować; rodzic nie może nic zapisać, więc deklaracje w demo trzeba
  zablokować albo oznaczyć jako „podgląd”.

### Priorytety — stosunek wartości do kosztu

| # | Propozycja | Zamyka | Koszt | Wartość |
| --- | --- | --- | --- | --- |
| 1 | R10 Klub w „Więcej” + podświetlenie | F8 | S | wysoka (kierownik na telefonie) |
| 2 | R3 Notatki dla rodziców | F4 | S | wysoka (zero nowych danych) |
| 3 | R14 Podpis zakresu drużyn | F15 | S | średnia (usuwa mylące liczby) |
| 4 | R5 Lista „kto nie odpowiedział” | F9 | S–M | wysoka (mniej dzwonienia) |
| 5 | R7 Bilans sezonu + turnieje | F10 | S–M | wysoka (pierwsze pytanie po sezonie) |
| 6 | R6 Eksport trenera | F6 | S–M | wysoka (koniec z przepisywaniem) |
| 7 | R1 Przypomnienia (push do rodzica) | F1, F2 | M | **bardzo wysoka** (rdzeń pętli) |
| 8 | R2 Odwołane + push o zmianie | F3 | M | bardzo wysoka (zaufanie do planu) |
| 9 | R4 Ogłoszenia drużyny | F5 | M–L | wysoka (koniec z grupą poza aplikacją) |
| 10 | R9 Godzina końca / zbiórka | F12 | M | średnia |
| 11 | R8 Trend zawodnika | F11 | M | średnia |
| 12 | R15 Zgody i kopia w Ustawieniach | F7, F16 | S | średnia (RODO) |
| 13 | R12 Usprawiedliwiony / spóźniony | F13 | S–M | średnia (decyzja produktowa) |
| 14 | R13 Ostrzeżenie o nakładce drużyn | F14 | S | niska/średnia |
| 15 | R16 Rodzic w demo | — | S–M | średnia (sprzedaż) |
| 16 | R11 Składki | — | L | wysoka dla klubów, ale duża |

---

## 6. Sugerowana kolejność wdrożeń

**Sprint A — „same wygrane” (2–3 dni, bez migracji poza R7/R10):**
R10 (Klub w „Więcej”), R3 (notatki dla rodziców), R14 (podpis zakresu drużyn),
R15 (zgody i kopia JSON w Ustawieniach), R7 (bilans sezonu).

**Sprint B — „pętla komunikacji” (tydzień, migracje + cron):**
R1 (przypomnienia z pushem do rodzica), R2 (odwołane + push o zmianie),
R5 (lista „kto nie odpowiedział”), R6 (eksport trenera).

**Sprint C — „głębsze funkcje” (2 tygodnie):**
R4 (ogłoszenia), R9 (godzina końca / zbiórka), R8 (trend zawodnika), R13 (nakładka drużyn).

**Backlog zależny od decyzji:** R11 (składki), R12 (usprawiedliwiony), R16 (rodzic w demo),
ICS/webcal jako subskrypcja planu (nowy endpoint, po R9).

Po każdym sprincie: aktualizacja `04-trasy-i-funkcje.md` (nowa trasa / nowe pole /
nowy cron) — patrz F18.

---

## 7. Ryzyka i decyzje produktowe do podjęcia

| Temat | Decyzja | Wpływ |
| --- | --- | --- |
| Push do rodzica na iPhone | najpierw instalacja PWA; czy wymagamy jej w regulaminie/instrukcji? | bez instalacji przypomnienia nie dotrą do części rodziców |
| Treść powiadomienia z imieniem dziecka | zostawić imię (jak w pushu do kadry) czy pisać ogólnie? | widać na zablokowanym ekranie |
| Odwołane wydarzenie | liczy się do frekwencji i statystyk? (proponuję: nie) | zmiana definicji procentu frekwencji |
| Usprawiedliwiony | wchodzi do procentu frekwencji? | ranking i raporty klubu |
| Składki | ręczne odhaczanie czy płatności online? | zakres, koszty, RODO |
| Ogłoszenia | kto może pisać (tylko kierownik / trener / kadra)? | nadużywanie kanału |
| Zakres drużyn | ujednolicić (wszystkie vs aktywna) czy tylko opisać? | przewidywalność liczb |
| `/profil` vs `/ustawienia` | scalać w jedno miejsce czy zostawić podział z jawnym wejściem? | RODO i eksport danych |

---

## 8. Jak zmierzyć, że rozwój działa

Metryki funkcjonalne (wszystkie policzalne z istniejących danych):

| Metryka | Dziś (do zmierzenia) | Cel po Etapie 1–2 |
| --- | --- | --- |
| % wydarzeń z kompletem deklaracji na 2 h przed startem | brak pomiaru | ≥ 80 % |
| % wydarzeń z wpisami obecności w dniu wydarzenia | kafel „do sprawdzenia” na pulpicie | 0 zaległych na koniec dnia |
| % zawodników z podpiętym kontem rodzica | pasek `KontaRodzicow` | ≥ 90 % |
| Średni czas od wysłania zaproszenia do przyjęcia | brak pomiaru | < 48 h |
| Liczba raportów CSV/PDF wygenerowanych w Klubie | do zmierzenia | rosnąca po R6 |
| % rodziców z włączonym pushem | 0 % (brak możliwości — F1) | ≥ 50 % po R1 |

---

## 9. Smoke test funkcjonalny na telefonie (do wykonania ręcznie)

1. `/dashboard` na 360 px: kapsuła = 4 linki (Pulpit, Kadra, Plan, Dane) + „Więcej”;
   „Więcej” otwiera arkusz z Sezonem, Drużynami, Ustawieniami; Escape i tło zamykają.
2. Wejście w `/klub` jako kierownik: sprawdzić, czy widać, gdzie się jest (dziś: nie
   — F8).
3. Rodzic: deklaracja „nieobecny + choroba” → push do kadry → trener cofa wpis →
   rodzic widzi zmianę bez odświeżania (auto 20 s).
4. Trener bez internetu: odhaczyć obecność, wrócić do sieci → kolejka wysłana,
   licznik „do wysłania” = 0.
5. `/sezon`: wpisać wynik 3:1 na wyjeździe → zielony (perspektywa naszej drużyny).
6. `/ustawienia` → czy da się dojść do zgód RODO i kopii JSON (dziś: nie — F7).
7. Zaproszenie rodzica: „Kopiuj wiadomość z instrukcją instalacji” → link, kroki
   iPhone/Android, ostrzeżenie o WhatsAppie.

---

## 10. Załącznik — gdzie sprawdzono każdą lukę

| Luka | Pliki / dowody |
| --- | --- |
| F1 | `lib/powiadomienia-wysylka.ts` (`kadraDruzyny`), `app/(rodzic)/rodzic/actions.ts:273`, 04 §3 |
| F2 | `vercel.json` (2 crony: `reset-demo`, `czyszczenie-zaproszen`), 08 §2, `lib/powiadomienia-tresci.ts` |
| F3 | `app/(app)/kalendarz/**/actions.ts` (brak `wyslijPush`), 03 §2 (`treningi.typ`) |
| F4 | `lib/schemas.ts:141`, brak `notatki` w `app/(rodzic)/**` |
| F5 | 03 §1 (brak tabeli ogłoszeń), `/rodzic/dziecko/[id]` (tylko `mailto:`) |
| F6 | `app/(app)/klub/page.tsx:44-50`, `app/api/klub/raport/route.ts`, brak eksportu w `/statystyki` i obecności |
| F7 | `components/nawigacja/dane.ts` (`NAV_GROUPS`), `components/BottomNav.tsx:108`, `app/(app)/profil/page.tsx:198,257` |
| F8 | `components/nawigacja/dane.ts:101-105`, `lib/nawigacja.ts:23-26`, `app/(app)/ustawienia/page.tsx:56-71`, `app/(app)/druzyny/page.tsx:18,64` |
| F9 | 04 §2.1 (`scalFrekwencje`), brak trasy z listą |
| F10 | `app/(app)/sezon/page.tsx:24`, `app/(app)/sezon/SezonClient.tsx` |
| F11 | `app/(app)/statystyki/page.tsx:113-118`, 03 §6 (`get_statystyki_druzyny`) |
| F12 | 03 §2 (`treningi` — tylko `godzina`) |
| F13 | 03 §2 (CHECK 4 wartości), `lib/statusy-obecnosci.ts` |
| F14 | `lib/kolizje-wydarzen-serwer.ts:34-41` |
| F15 | 04 §2.1, §2.5, §2.6 |
| F16 | 04 §2.8 („duplikacja świadoma”), `app/(app)/profil/page.tsx`, `app/(app)/ustawienia/page.tsx` |
| F17 | `app/(app)/zawodnicy/import/ImportForm.tsx` (wklejka + `type="file"`), brak masowej edycji |
| F18 | `docs/dokumentacja/04-trasy-i-funkcje.md` — brak `/klub` |
