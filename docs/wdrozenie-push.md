# Wdrożenie powiadomień push — plan i lista kontrolna

> **Zapis historyczny (2026-12-08).** Plan został wykonany: kod push jest
> wdrożony, para VAPID stoi w Vercelu, auto-deploy działa. Dokument trzyma
> wartość jako **lista kontrolna testów na urządzeniach** (sekcja 5)
> i **instrukcja diagnostyki** (sekcja 8), a nie jako źródło bieżącego stanu —
> ten opisują `README.md`, `docs/dokumentacja/08-wdrozenie-i-eksploatacja.md`
> i `supabase/README.md`. Otwarte decyzje produktowe zbierane są w
> `docs/dokumentacja/09-znane-rozbieznosci.md`.

Stan na 2026-12-08 (wieczór). Kod push jest kompletny i **wdrożony na produkcję**
(deployment `talent-9czxosgba-alexkey185-7970.vercel.app` z commita `d0b56c0`),
para VAPID stoi w Vercelu (Production/Preview/Development), migracja
`20261206180000_powiadomienia` jest na produkcyjnej bazie, a **auto-deploy działa**:
sekrety `VERCEL_TOKEN`/`VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` są w GitHubie i deploy
z Actions przeszedł (`www.talentapp.pl` przepięty na nowe wdrożenie).
Zostały testy na urządzeniach (sekcja 5) i włączenie Sentry (sekcja 8 — SDK jest
w kodzie, ale **bez `NEXT_PUBLIC_SENTRY_DSN` nic nie wysyła**).

Sekcja 2 opisuje poprawki, które psuły zaufanie do funkcji (demo i tag),
sekcja 2a — rundę utwardzania z 2026-12-08 (TTL, Sentry, antyspam, badge,
`pushsubscriptionchange`, auto-deploy), sekcja 3 — stan konfiguracji z dowodami,
sekcja 8 — diagnostykę (logi Vercela i Sentry).

## 1. Jak działa łańcuch (skrót)

```
PushToggle (klient)  →  zapiszSubskrypcje / wyslijPowiadomienieTestowe (server action)
    → public.push_subscriptions (RLS: własny user_id)
rodzic: ustawDeklaracje → after() → powiadomKadreOZgloszeniu
    → lib/push.ts (web-push, VAPID) → push service → public/sw.js
    → klik → /kalendarz/{id}/obecnosc   (lista obecności tego wydarzenia)
```

`powiadomKadreOZgloszeniu` obsługuje **obie** deklaracje rodzica — nieobecność
(`Zgłoszona nieobecność`, §1a) i obecność (`Zgłoszona obecność`, §2b).

### 1a. Pełna treść powiadomienia o zgłoszeniu

`lib/powiadomienia-tresci.ts` + `lib/powiadomienia-wysylka.ts` składają payload:

```json
{
  "title": "Zgłoszona nieobecność: Jan Barański",
  "body": "12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.",
  "url": "/kalendarz/42/obecnosc",
  "tag": "nieobecnosc-7-2026-12-12",
  "icon": "/icons/icon-192.png",
  "badge": "/icons/badge-72.png"
}
```

| Pole | Znaczenie |
| --- | --- |
| `title` | imię i nazwisko zawodnika — trener od razu wie, kogo dotyczy |
| `body` | `data · powód` (`12.12.2026 – 15.12.2026` dla zakresu) + zachęta do odhaczenia |
| `url` | **lista obecności tego wydarzenia** (`urlObecnosci(treningId)`); po kliknięciu `sw.js` przenosi istniejącą kartę albo otwiera nową |
| `tag` | `nieobecnosc-{zawodnikId}-{dataOd}` — dwa różne zgłoszenia nie zastępują się, korekta tego samego dnia tak. Push o **obecności** ma `obecnosc-{treningId}` (jeden alert na wydarzenie, §2b) |
| `icon` | kolorowa ikona aplikacji 192 px (to, co widać w powiadomieniu) |
| `badge` | monochromatyczna sylwetka 72 px (`public/icons/badge-72.png`, generowana przez `scripts/generate-badge-72.mjs`) — Android przycina `badge` do sylwetki i pokazuje w pasku stanu |

Zgłoszenie **obecności** (`trescZgloszonejObecnosci()`) wygląda tak:

```json
{
  "title": "Zgłoszona obecność: Jan Barański",
  "body": "12.12.2026 · 8 obecnych, 1 nieobecny. Kliknij, aby zobaczyć listę.",
  "url": "/kalendarz/42/obecnosc",
  "tag": "obecnosc-42",
  "icon": "/icons/icon-192.png",
  "badge": "/icons/badge-72.png"
}
```

Strona `/kalendarz/[id]/obecnosc` wymaga aktywnej drużyny i członkostwa w kadrze
(RLS `team_role_is_member`) — czyli trafia tam dokładnie ten, kto dostał push.
Test `lib/powiadomienia-tresci.test.ts` pilnuje, że trasa nadal istnieje.
Od 2026-12-08 ta strona pokazuje też **plakietkę deklaracji** („zgłoszona ·
Choroba”) przy nazwisku zawodnika, więc trener widzi od razu, kogo dotyczy push
— wcześniej musiał kojarzyć nazwisko z treści powiadomienia.

## 2. Co poprawiono w kodzie (commit 75a7c23)

| Problem | Rozwiązanie |
| --- | --- |
| `/demo` loguje wszystkich na **jedno** konto (`lib/demo.ts`), więc subskrypcja zebrana na demo wysyłałaby cudze zgłoszenia na prywatny telefon | `kontoDemo()` w `lib/powiadomienia-akcje.ts` blokuje `zapiszSubskrypcje` i test; karta w `/ustawienia` pokazuje wtedy wyjaśnienie (`blokada`), bez martwego przycisku |
| Jeden tag `nieobecnosc-zgloszona` zastępował poprzednie powiadomienie — trener widział tylko ostatnie zgłoszenie | `tagNieobecnosci(zawodnikId, dataOd)` w `lib/powiadomienia-tresci.ts` (+ testy) |
| `await powiadomKadreOZgloszeniu(...)` blokował odpowiedź dla rodzica | `after()` z `next/server` — deklaracja jest w bazie, push leci po odpowiedzi |
| Karta obiecywała e-mail („zobaczysz w aplikacji i e-mailem”), a `lib/email.ts` nie ma **żadnego** wywołania | usunięta gałąź `emailWlaczony`; `.env.example` mówi wprost, że Resend jest nieużywany |
| Panel rodzica pokazywał przełącznik, który nic nie robił (push dostaje kadra) | karta z wyjaśnieniem w `/rodzic/ustawienia`, martwa sekcja zdjęta z pulpitu `/rodzic`; od 2026-12-25 przełącznik wraca — push dla rodzica jest odblokowany (patrz §2c) |

## 2a. Runda utwardzania (2026-12-08)

Dziewięć luk z oceny gotowości (7,5/10) — wszystkie zamknięte w kodzie.
Kolumna „Test” mówi, co konkretnie pilnuje, żeby luka nie wróciła.

| Luka | Rozwiązanie | Test |
| --- | --- | --- |
| TTL 1 h — trener bez telefonu w zasięgu tracił powiadomienie | `TTL_SEKUNDY = 12 * 60 * 60` w `lib/push.ts` | `lib/push.test.ts` → „trzyma wiadomość 12 godzin” |
| Błędy push tylko w `console.error` (nikt nie czyta logów funkcji) | `Sentry.captureException` przy odczycie subskrypcji, przy błędzie wysyłki innym niż 404/410 i w `powiadomKadreOZgloszeniu` | „inny błąd … trafia do Sentry”, „błąd odczytu … nie po cichu” |
| Rodzic mógł klikać w kółko i generować serię pushy | `czyPowiadomicKadre()` (`lib/powiadomienia-tresci.ts`) — okno 2 min liczone po `updated_at` deklaracji, bez nowej tabeli i migracji; okno obejmuje tylko potwierdzenia **obecności** (nieobecność dociera zawsze) | przypadki w `lib/powiadomienia-tresci.test.ts` |
| Zgłaszający dostawał push o własnym zgłoszeniu (rodzic-trener) | `zglaszajacyId` w `NieobecnoscDoPowiadomienia` + filtr w `powiadomKadreOZgloszeniu` | „nie powiadamia zgłaszającego…”, „gdy cała kadra to zgłaszający, nie wysyła nic” |
| `badge` = kolorowa ikona 192 px (na Androidzie biała plama) | `public/icons/badge-72.png` + generator `scripts/generate-badge-72.mjs` (bez zależności) | payload w `lib/push.test.ts` sprawdza ścieżkę |
| Brak `pushsubscriptionchange` — unieważniona subskrypcja wypadała z obiegu | handler w `public/sw.js` + `GET /api/push/klucz` + `POST /api/push/subskrypcja` (SW nie woła Server Action) | ręcznie: wyczyść dane witryny i sprawdź świeży wiersz w `push_subscriptions` |
| Zero testów `wyslijPush` i `kadraDruzyny` | `lib/push.test.ts` (13 testów, mocki bazy/web-push/Sentry) i `lib/powiadomienia-wysylka.test.ts` (8) | `npm test` |
| `git push` nie budował — deploy tylko ręczny | `.github/workflows/deploy.yml`: `workflow_run` na zielone `CI` → `vercel deploy --prod`; bez sekretów kończy się `notice` | pierwszy push po dodaniu sekretów |
| Lista obecności nie mówiła, kto zgłosił nieobecność | dopisek „Nieobecny · Choroba” przy statusie w `ZawodnikRow` (dane z `deklaracje_obecnosci`, etykieta z `etykietaPowoduNieobecnosci`) | ręcznie na `/kalendarz/{id}/obecnosc` |

Dodatkowo: martwy `lib/email.ts` (Resend, zero wywołań) **usunięty**,
`.env.example` nie obiecuje już maili, a `NEXT_PUBLIC_SENTRY_DSN` ma w nim
własną sekcję. Typy pól: `deklaracje_obecnosci.powod` po stronie klienta
tłumaczy `POWOD_LABEL` z `lib/deklaracje.ts`.

## 2b. Push także o zadeklarowanej obecności (2026-12-09)

Do tej pory kadra dostawała push **tylko** o nieobecności — potwierdzenie
przyjścia przez rodzica było widoczne wyłącznie w liczniku na pulpicie.

| Element | Rozwiązanie | Test |
| --- | --- | --- |
| `czyPowiadomicKadre()` przepuszczał wyłącznie `nieobecny` | funkcja przyjmuje oba statusy; nadal pomija powtórzenie tego samego statusu (korekta powodu) i stosuje okno 2 min wyłącznie do potwierdzeń **obecności** — nieobecność dociera zawsze | „pierwsza deklaracja obecności też powiadamia kadrę”, „powtórzone »obecny« … nie dubluje pusha”, „powrót z nieobecności na obecność powiadamia”, „poprawka »obecny« → »nieobecny« w kilka sekund dociera do kadry” |
| Alert „per zawodnik” przy obecności = kilkanaście wpisów przed każdym treningiem | `tagObecnosci(treningId)` — **jeden** alert na wydarzenie; kolejne potwierdzenia go zastępują | „tag jest wspólny dla wydarzenia…”, „nie łączy pusha o obecności z alertem o nieobecności” |
| Sama treść „X zgłosił obecność” nic nie wnosi | `trescZgloszonejObecnosci()` dokłada licznik z `policzDeklaracje()` (service_role): „8 obecnych, 1 nieobecny” | „też powiadamia kadrę i niesie licznik zgłoszeń wydarzenia” |
| Odczyt licznika mógłby wywalić push | `policzDeklaracje()` zwraca `null` przy błędzie → treść bez liczb, `console.warn`, bez Sentry | „błąd licznika nie blokuje pusha — treść leci bez liczb” |
| Powód nieobecności mógłby wyciec do treści o obecności | `powod` w `DeklaracjaDoPowiadomienia` jest opcjonalny; akcja ustawia `null` przy `obecny` | typ `DeklaracjaDoPowiadomienia` + testy treści |

Zmiany nazw: `NieobecnoscDoPowiadomienia` → `DeklaracjaDoPowiadomienia`
(doszedł `status`, `powod` przestał być wymagany). Nazwa funkcji
`powiadomKadreOZgloszeniu()` została — „zgłoszenie” obejmuje oba statusy.

Stan testów po zmianie: **301 testów w 25 plikach** (`npm test`).

## 2c. Push dla rodzica — etap 1 (2026-12-25)

Do tej pory przełącznik push w `/rodzic/ustawienia` był tylko informacją
(„push dostaje kadra”), a rodzic nie miał jak włączyć powiadomień. Etap 1
odblokowuje **subskrypcję rodzica, testowy push i warstwę odbiorców** — bez
wysyłania jeszcze czegokolwiek do rodziców i bez zmian w bazie.

| Element | Rozwiązanie | Test |
| --- | --- | --- |
| Rodzic nie mógł włączyć pusha | `/rodzic/ustawienia` renderuje ten sam `PushToggle` co `/ustawienia`; blokada została **tylko** dla konta demo (`isDemo`) — demo jest wspólne dla wszystkich odwiedzających | `tests/14-rodzic-ustawienia.spec.ts` (karta „Powiadomienia”, brak starego komunikatu o blokadzie) |
| Akcje push sprawdzały rolę? | Nie sprawdzały i nie sprawdzają — `zapiszSubskrypcje`, `usunSubskrypcje` i `wyslijPowiadomienieTestowe` wymagają tylko sesji (+ `kontoDemo()`); RLS `push_subscriptions_*_own` wiąże wiersz z `auth.uid()`, więc rodzic zapisuje wyłącznie swoją subskrypcję | `lib/powiadomienia-tresci.test.ts` (`urlTestowegoPusha`) |
| Testowy push prowadził na `/` (pulpit trenera) | `urlTestowegoPusha(czyRodzicBezKadry)` → `/rodzic` dla konta wyłącznie rodzica, `/` dla kadry; rolę ustala `isParentOnly()`, a jego błąd nie wywala akcji (zostaje `/`) | „rodzica bez kadry prowadzi na jego panel”, „obie trasy istnieją w routingu” |
| iOS w Safari (bez ikony) nie ma `PushManager` | komunikat o instalacji + link „Jak dodać ikonę na ekran główny” → `/instalacja` (bez tego był tylko tekst) | ręcznie na iPhone |
| Nie było jak wysłać pusha do rodziców | `rodziceDruzyny(druzynaId)` w `lib/powiadomienia-wysylka.ts` — `service_role`, opiekunowie zawodników drużyny, deduplikacja po `user_id` (rodzeństwo = jedno powiadomienie); błąd = log + Sentry + pusta tablica | `lib/powiadomienia-wysylka.test.ts` → `describe('rodziceDruzyny')` (7 przypadków) |
| Copy obiecywało push tylko kadrze | `/instalacja` i `lib/instalacja.ts`: po dodaniu ikony rodzic włącza powiadomienia (zmiany planu, przypomnienia), kadra — alerty o zgłoszeniach; krok iPhone kończy się obietnicą powiadomień | `lib/instalacja.test.ts` (2 nowe przypadki) |

Czego **nie** ma jeszcze w tym etapie (świadomie): odwołanych zajęć, zmiany
planu z pushem i crona przypomnień — to kolejne etapy, które wołają
`rodziceDruzyny()` i `wyslijPush()`. Do tego czasu rodzic, który włączy push,
dostanie wyłącznie powiadomienie testowe („Wyślij test”). Kafel „Konta
rodziców” w `/kadra` nadal nie liczy subskrypcji push (został przepisany
z pokrycia push na pokrycie kont — patrz `lib/konta-rodzicow.ts`).

## 3. Stan konfiguracji (sprawdzony 2026-12-08)

Sprawdzone komendami `vercel env ls`, `supabase migration list`,
`supabase inspect db table-stats` i zapytaniem REST do `push_subscriptions`:

| Element | Stan | Dowód |
| --- | --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | dodany (Config) w **Production**, **Preview**, **Development** | `vercel env ls` w projekcie `talent` |
| `VAPID_PRIVATE_KEY` | dodany (Secret) w **Production**, **Preview**, **Development** | jw. |
| Migracja `20261206180000_powiadomienia` | **wgrana** na zdalną bazę | `supabase migration list` — Local == Remote dla wszystkich 10 migracji |
| Tabela `public.push_subscriptions` | istnieje i jest wystawiona przez REST (200, 0 wierszy) | `GET /rest/v1/push_subscriptions?select=id` |
| Jeden czy dwa projekty Supabase? | **jeden** (`trener`, ref `sufgevfrpxnhlmaerbsy`) dla Production i Preview → **jedna para VAPID obowiązkowa w obu** i taka właśnie stoi | `supabase projects list` + `NEXT_PUBLIC_SUPABASE_URL` |
| Sekret `SUPABASE_DB_URL` w GitHubie | **niepotrzebny do tego wdrożenia** — migracja jest już na bazie; przyda się dopiero przy kolejnej | — |
| Sekrety `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` w GitHubie | **dodane** (2026-12-08) — `workflow_dispatch` na `main` przeszedł i przepiął alias, więc `git push` do `main` wdraża sam po zielonym CI | przebieg `Deploy (Vercel)` w Actions + `vercel inspect https://www.talentapp.pl` (nowe `id`, `target: production`, `Ready`) |
| `VAPID_SUBJECT` | brak — działa fallback `mailto:kontakt@talentapp.pl` z `lib/push.ts`; dodaj, gdy będzie prawdziwa skrzynka do zgłoszeń nadużyć | `vercel env add VAPID_SUBJECT --environment production` |
| `NEXT_PUBLIC_SENTRY_DSN` | **brak** w Vercelu i w `.env.local` → SDK Sentry nie startuje, błędy push trafiają tylko do `console.error` (logi Vercela). Kod ma już wszystkie `captureException` i `dataCollection` | `vercel env ls production` (brak wpisu `SENTRY*`); instrukcja włączenia — sekcja 8 |
| Kod na produkcji | **aktualny** — deployment `talent-9czxosgba-alexkey185-7970.vercel.app` (`dpl_DZZmhV5MzufCaiFHrQ9kAW9YFbkw`) z commita `d0b56c0`, alias `www.talentapp.pl`; `sw.js` serwowany z produkcji zawiera `pushsubscriptionchange`, `badge-72.png`, `/api/push/klucz`, `/api/push/subskrypcja` | `vercel inspect https://www.talentapp.pl`, `curl -s https://www.talentapp.pl/sw.js`, `curl -I /icons/badge-72.png` → 200 `image/png`, `curl -s /api/push/klucz` → klucz VAPID |

Uwaga: w koncie są dwa projekty, `talent` (produkcja, `www.talentapp.pl`)
i `talent-v2` (ostatni deployment 53 dni temu). Zmienne dodawano tylko do
`talent` — nie linkuj repo do `talent-v2`.

## 4. Co zostało do zrobienia

Konfiguracja jest gotowa, kod wdrożony, auto-deploy działa. Zostały testy na
sprzęcie, włączenie Sentry i jedna decyzja (martwa tabela `panel_odczyty`).

Zrobione:
1. ~~**Wdróż nowy kod na produkcję.**~~ `vercel --prod` z `8578cd2` →
   `talent-nk34lyrm2-alexkey185-7970.vercel.app`, alias `www.talentapp.pl`,
   status Ready. Od 2026-12-08 push do `main` **ma** wdrażać sam
   (`.github/workflows/deploy.yml`, sekcja 2a) — po dodaniu sekretów; do tego
   czasu deploy zostaje ręczny. Nie klikaj „Redeploy” na starym wdrożeniu,
   bo przebuduje stary commit.
2. ~~**Sprawdź kartę:**~~ `https://www.talentapp.pl/ustawienia` ma przycisk
   „Włącz powiadomienia” (nie „nie skonfigurowano”) — potwierdzone na desktopie.
3. ~~**Test łańcucha:**~~ subskrypcja z desktopu (`Windows / Chrome`) zapisała
   się w `push_subscriptions`, a „Wyślij test” ustawił `last_used_at` 9 s później
   — czyli VAPID → zgoda → RLS insert → server action → web-push → FCM działa.
   `npm run dev` (localhost) używa tej samej bazy co produkcja i wystarcza do
   testów; `npm run dev:local` wymaga Dockera, którego tu nie ma.

Zostało (szczegóły w sekcji 5):
4. **Testy na urządzeniach** — Android z zamkniętą aplikacją, iPhone
   z ekranu początkowego, zgłoszenie nieobecności od rodzica (klik ma
   prowadzić na `/kalendarz/{id}/obecnosc`), plakietka deklaracji na liście,
   „Wyłącz”.
5. **Opcjonalnie `VAPID_SUBJECT`**, gdy będzie prawdziwa skrzynka do zgłoszeń
   nadużyć:
   ```
   vercel env add VAPID_SUBJECT --environment production --value "mailto:adres@talentapp.pl" --yes
   ```
   Bez tego `lib/push.ts` używa fallbacku `mailto:kontakt@talentapp.pl`.
6. ~~**Sekrety auto-deployu**~~ — dodane 2026-12-08 przez panel GitHuba
   (`VERCEL_TOKEN`, `VERCEL_ORG_ID = team_qdOoJhYJm1lPFyYWRhWVdk6z`,
   `VERCEL_PROJECT_ID = prj_WuTs8MEMFnMGZTeFP3npWRmMp6wP`). Deploy z Actions
   przeszedł i przepiął `www.talentapp.pl`. Gdyby trzeba było odpalić go ręcznie:
   Actions → `Deploy (Vercel)` → **Run workflow** na `main`
   (`workflow_dispatch` w `.github/workflows/deploy.yml`).
   Odpalić deploy bez czekania na CI: `vercel --prod`.
7. **Włącz Sentry** — kroki w sekcji 8. Najkrótsza wersja:
   `vercel env add NEXT_PUBLIC_SENTRY_DSN` (production **i** preview),
   potem `vercel --prod`, bo `NEXT_PUBLIC_*` wchodzi do bundle'a przy buildzie.

## 5. Weryfikacja na urządzeniach

| Urządzenie | Co sprawdzić |
| --- | --- |
| **zanim cokolwiek** | otwórz PWA i kliknij „Odśwież” w toaście o nowej wersji (albo zamknij wszystkie okna PWA). `public/sw.js` **nie** ma `skipWaiting()` w `install`, więc nowy worker czeka — bez tego kliknięcia testujesz stary kod (brak `pushsubscriptionchange`, stara ścieżka `badge`). Cache: `talent-static-v10`. Szczegóły w sekcji 8e |
| desktop (Chrome/Edge/Firefox) | „Włącz powiadomienia” → „Wyślij test” → alert systemowy; klik przenosi na `/` (kadra) albo `/rodzic` (konto wyłącznie rodzica — `urlTestowegoPusha`) |
| Android Chrome | push dociera przy zamkniętej aplikacji; po restarcie telefonu nadal działa |
| iPhone (iOS 16.4+) | najpierw „Dodaj do ekranu początkowego”, potem karta w `/ustawienia`; bez instalacji karta pokazuje instrukcję |
| `/instalacja` | iPhone: kroki Safari + ostrzeżenie o Chrome na iOS; link otwarty z WhatsAppa pokazuje „⋯ → Otwórz w przeglądarce”; Android: przycisk „Zainstaluj teraz” (systemowy prompt); po instalacji karta zmienia się w „Talent jest już na ekranie głównym” |
| zaproszenie | „Utwórz link” → „Kopiuj wiadomość z instrukcją instalacji” wkleja w WhatsAppa link + kroki + adres `/instalacja` |
| kafel „Konta rodziców” | `/kadra` pokazuje „Brak podpiętych rodziców” albo „N z M zawodników ma konto rodzica”; po podpięciu rodzica z karty zawodnika liczba rośnie po odświeżeniu, a przy komplecie kafel znika (subskrypcji push nie liczy — push dostaje wyłącznie kadra) |
| trener (całość) | rodzic zgłasza nieobecność → push „Zgłoszona nieobecność: …”; drugie zgłoszenie **innego** dziecka nie kasuje pierwszego |
| rodzic (push) | `/rodzic/ustawienia` → „Włącz powiadomienia” → „Wyślij test” → alert systemowy, klik przenosi na `/rodzic`; na iPhone w Safari (bez ikony) zamiast przycisku komunikat + link „Jak dodać ikonę na ekran główny” |
| trener (obecność) | rodzic klika „Obecny” → push „Zgłoszona obecność: … · N obecnych”; kolejne potwierdzenia **zastępują** ten sam alert (tag per wydarzenie) i podbijają licznik, zamiast mnożyć wpisy |
| powód przy statusie | po zgłoszeniu `/kalendarz/{id}/obecnosc` pokazuje przy statusie „Nieobecny · Choroba”; po zmianie zdania na „obecny” (u trenera albo u rodzica) powód znika po obu stronach |
| zasięg/TTL | wyłącz telefon na kilka godzin po zgłoszeniu, potem włącz: powiadomienie ma czekać (TTL 12 h) |
| antyspam | seria potwierdzeń **obecności** w ciągu 2 min daje **jeden** push (kolejny zastępuje poprzedni); poprawka „obecny” → „nieobecny” dociera **zawsze** |
| zgłaszający | konto, które samo zgłosiło nieobecność (rodzic-trener), nie dostaje pusha o własnym zgłoszeniu |
| odświeżenie subskrypcji | wyczyść dane witryny / odbierz zgodę i przywróć → `pushsubscriptions` ma nowy wiersz (handler `pushsubscriptionchange`) |
| baza | po wysyłce `last_used_at` w `push_subscriptions` jest świeży |
| sprzątanie | „Wyłącz” usuwa wiersz; martwy endpoint (404/410) też jest usuwany przez `lib/push.ts` |

```sql
select user_id, created_at, last_used_at, user_agent
from public.push_subscriptions
order by created_at desc
limit 20;
```

## 6. Rollback

- **Zły deploy:** `vercel rollback` cofa alias produkcji na poprzedni deployment.
  **Nie** klikaj „Redeploy” na starym wdrożeniu — to przebudowuje stary commit
  i rozjeżdża historię; trwałe cofnięcie to `git revert <hash>` + push (CI →
  auto-deploy).
- **Push przestał działać / złe klucze:** usuń `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
  z Vercela i zrób redeploy → karta wraca do stanu „nie skonfigurowano”,
  aplikacja działa dalej (kod nie rzuca, `lib/push.ts` loguje pominięcie).
- **Migracja:** `20261206180000_powiadomienia.sql` jest addytywna; rollback to
  `drop table push_subscriptions`, ale kasuje wtedy wszystkie subskrypcje.
- **Powrót do blokady demo:** usunięcie warunku w `kontoDemo()` przywraca zapis
  subskrypcji na wspólnym koncie — nie robić bez zmiany modelu demo.

## 7. Decyzje otwarte

| Temat | Stan | Rekomendacja |
| --- | --- | --- |
| ~~`pushsubscriptionchange` w `public/sw.js`~~ | **zrobione** (2026-12-08): handler + `GET /api/push/klucz` + `POST /api/push/subskrypcja` | nic — sprawdzić tylko, czy po wyczyszczeniu danych witryny wiersz wraca sam |
| `panel_odczyty` (tabela + typy, zero użyć) | martwa od początku | drop osobną migracją **po** potwierdzeniu, że nie wróci funkcja „nowości w panelu”. Wymaga `SUPABASE_DB_URL` (hasła do bazy nie ma w repo), a dropu nie da się cofnąć — dlatego świadomie **nie** zrobione w tej rundzie |
| ~~ikona `badge`~~ | **zrobione**: `public/icons/badge-72.png` (monochromatyczna sylwetka dzwonka 72 px) + generator `scripts/generate-badge-72.mjs` | podmienić grafikę = podmienić plik i `node scripts/generate-badge-72.mjs` |
| ~~e-mail jako kanał zapasowy~~ | **zrobione**: `lib/email.ts` usunięty 2026-12-08, `.env.example` bez Resend. **Zaktualizowane 2026-12-10**: mail wrócił jako moduł z prawdziwym wywołaniem (`createParentInvite` → `after()` → Resend), wyłącznie dla zaproszeń dla rodziców — push o deklaracjach nadal bez maila | gdyby mail miał objąć powiadomienia, to osobna decyzja produktowa (skrzynka trenera), nie dopisanie wywołania |
| okno deduplikacji 2 min | `OKNO_DEDUPLIKACJI_MS` w `lib/powiadomienia-tresci.ts`; dotyczy wyłącznie potwierdzeń **obecności** — nieobecność powiadamia zawsze | zwiększyć, jeśli w praktyce zdarzają się serie pushy o obecności; zmniejszyć do 0, jeśli ktoś zgłasza „nie dostałem powiadomienia o obecności” tuż po poprawce deklaracji |

## 8. Diagnostyka: logi Vercela i Sentry

### 8a. Co działa od razu — logi Vercela

Każde miejsce, które raportuje do Sentry, ma też `console.error`, więc bez
żadnej konfiguracji widać je w **https://vercel.com/alexkey185-7970/talent/logs**
(filtruj po `[push]` / `[powiadomienia]`).

| Log | Znaczenie | Co zrobić |
| --- | --- | --- |
| `[push] nie udało się pobrać subskrypcji` | odczyt `push_subscriptions` padł — push **nie poszedł do nikogo** z tego wywołania | sprawdź `SUPABASE_SERVICE_ROLE_KEY` w env i stan bazy; błąd idzie też do Sentry jako `etap:odczyt-subskrypcji` |
| `[push] błąd wysyłki: 401` | para VAPID nie pasuje do zapisanej subskrypcji (klucz zmieniony po zapisie) | użytkownik musi raz „Wyłącz → Włącz”; nowe subskrypcje łapie `pushsubscriptionchange` |
| `[push] błąd wysyłki: 403` | push service odrzucił nadawcę | sprawdź `VAPID_SUBJECT` (fallback `mailto:kontakt@talentapp.pl`) |
| `[push] błąd wysyłki: 413` | payload > 4 KB | skróć `body` w `lib/powiadomienia-tresci.ts` (imię + powód, bez zdań) |
| `[push] błąd wysyłki: 429` | rate-limit push service | przejściowe — odczekaj; jeśli powtarzalne, zmniejsz liczbę pushy (dedupe) |
| *(brak wpisu)* `404` / `410` | subskrypcja wygasła — **celowo** nie logujemy | `lib/push.ts` sam usuwa wiersz; to nie jest błąd |
| `[powiadomienia] zgłoszenie:` | wyjątek w `powiadomKadreOZgloszeniu` (np. `kadraDruzyny` padło) | deklaracja jest w bazie, push nie poszedł; sprawdź Sentry `etap:zgloszenie` |
| `[push] zapis/usuwanie/czyszczenie subskrypcji` | panel `/ustawienia` | zwykle RLS lub wygasła sesja |

Stan wysyłki weryfikuj w bazie (zapytanie w sekcji 5): świeży `last_used_at`
znaczy „dotarło do push service”.

### 8b. Włączenie Sentry (ok. 15 min)

SDK jest już wpięty (`instrumentation.ts`, `instrumentation-client.ts`,
`Sentry.captureException` w `lib/push.ts` i `lib/powiadomienia-wysylka.ts`), ale
**bez DSN nie startuje** — sprawdzone 2026-12-08: brak `SENTRY*` w `vercel env ls`
i w `.env.local`.

1. https://sentry.io/signup/ → plan **Developer** (5 000 błędów/mies. — z zapasem)
   → **Create project** → platforma **Next.js**.
2. Skopiuj **DSN** i dodaj go do obu środowisk (musi być `NEXT_PUBLIC_`, bo trafia
   też do kodu w przeglądarce):
   ```
   $dsn = 'https://...@oNNNN.ingest.sentry.io/NNNN'
   $dsn | vercel env add NEXT_PUBLIC_SENTRY_DSN production
   $dsn | vercel env add NEXT_PUBLIC_SENTRY_DSN preview
   ```
   Do testów lokalnych: ta sama linia w `.env.local`.
3. **Przebuduj** — `NEXT_PUBLIC_*` jest wbudowywane przy buildzie, więc samo
   dodanie zmiennej nic nie zmienia: `vercel --prod`.
4. Opcjonalnie czytelne stack trace'y (source mapy): `SENTRY_ORG` (slug),
   `SENTRY_PROJECT` (slug), `SENTRY_AUTH_TOKEN` (scope `project:releases`,
   https://sentry.io/settings/auth-tokens/). `next.config.ts` czyta je przez
   `withSentryConfig`; bez nich build przechodzi, ale frame'y są zminifikowane.
5. Weryfikacja: w Sentry kliknij **„Send a test event”** → Issues. Potem test
   pusha — brak wpisów = push działa czysto.

Uwaga: DSN nie jest sekretem (i tak ląduje w JS). Sekretem jest `SENTRY_AUTH_TOKEN`.

### 8c. Gdzie patrzeć i jak filtrować

- **Issues:** https://sentry.io/issues/ — filtr `environment:production`,
  `release` = SHA commita z `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`, więc widać,
  z którym deployem błąd wszedł.
- Tagi dodane w kodzie:
  - `obszar:push` — problemy z odczytem/wysyłką
  - `etap:wysylka` — push service odrzucił; w `extra`: `statusCode`, `subskrypcjaId`
  - `etap:odczyt-subskrypcji` — nie udało się pobrać subskrypcji
  - `obszar:powiadomienia` + `etap:zgloszenie` — wyjątek w przepływie zgłoszenia
- **Alert:** Alerts → Create Alert → Issues → filtr `obszar:push` → e-mail/Slack.
  Wtedy dowiesz się o awarii pusha, zanim zauważy to trener.

### 8d. Czego celowo nie raportujemy

- `404`/`410` przy wysyłce (wygasła subskrypcja — normalne życie),
- danych osobowych: `dataCollection` wyłącza `userInfo`, cookies, nagłówki HTTP,
  query params i ciała żądań (`instrumentation.ts` i `instrumentation-client.ts`),
- session replayów (`replaysSessionSampleRate: 0`),
- transakcji w całości: `tracesSampleRate` 0,1 (serwer) i 0,05 (klient).

### 8e. Świeży service worker — warunek każdego testu

`public/sw.js` **nie** ma `skipWaiting()` w `install` (świadoma decyzja: nie
przeładowujemy aplikacji w środku pracy). Nowy worker czeka, a
`components/ServiceWorkerRegister.tsx` pokazuje toast **„Odśwież”**, który
wysyła `SKIP_WAITING`. Konsekwencja dla testów: na urządzeniu, gdzie PWA już
stoi, **trzeba kliknąć „Odśwież”** (albo zamknąć wszystkie okna PWA), inaczej
telefon dalej pracuje na starym SW — bez `pushsubscriptionchange` i ze starą
ścieżką `badge`. Nazwa cache: `talent-static-v10` (stare wersje są kasowane
w `activate`). Serwowane `sw.js` ma `Cache-Control: max-age=0, must-revalidate`,
więc przeglądarka zawsze sprawdzi nową wersję.

