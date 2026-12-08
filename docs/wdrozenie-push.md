# Wdrożenie powiadomień push — plan i lista kontrolna

Stan na 2026-12-08. Kod push jest kompletny i **wdrożony na produkcję**
(deployment z commita `8578cd2`), para VAPID stoi w Vercelu
(Production/Preview/Development), migracja `20261206180000_powiadomienia`
jest na produkcyjnej bazie. Zostały testy na urządzeniach. Sekcja 2 opisuje
poprawki, które psuły zaufanie do funkcji (demo i tag), sekcja 3 — stan
konfiguracji z dowodami.

## 1. Jak działa łańcuch (skrót)

```
PushToggle (klient)  →  zapiszSubskrypcje / wyslijPowiadomienieTestowe (server action)
    → public.push_subscriptions (RLS: własny user_id)
rodzic: ustawDeklaracje → after() → powiadomKadreOZgloszeniu
    → lib/push.ts (web-push, VAPID) → push service → public/sw.js
    → klik → /kalendarz/{id}/obecnosc   (lista obecności tego wydarzenia)
```

### 1a. Pełna treść powiadomienia o zgłoszeniu

`lib/powiadomienia-tresci.ts` + `lib/powiadomienia-wysylka.ts` składają payload:

```json
{
  "title": "Zgłoszona nieobecność: Jan Barański",
  "body": "12.12.2026 · Choroba. Kliknij, aby uzupełnić obecność.",
  "url": "/kalendarz/42/obecnosc",
  "tag": "nieobecnosc-7-2026-12-12",
  "icon": "/icons/icon-192.png",
  "badge": "/icons/icon-192.png"
}
```

| Pole | Znaczenie |
| --- | --- |
| `title` | imię i nazwisko zawodnika — trener od razu wie, kogo dotyczy |
| `body` | `data · powód` (`12.12.2026 – 15.12.2026` dla zakresu) + zachęta do odhaczenia |
| `url` | **lista obecności tego wydarzenia** (`urlObecnosci(treningId)`); po kliknięciu `sw.js` przenosi istniejącą kartę albo otwiera nową |
| `tag` | `nieobecnosc-{zawodnikId}-{dataOd}` — dwa różne zgłoszenia nie zastępują się, korekta tego samego dnia tak |
| `icon`/`badge` | ikona aplikacji; docelowo osobny monochromatyczny badge 72 px (na razie 192 px, system sam skaluje) |

Strona `/kalendarz/[id]/obecnosc` wymaga aktywnej drużyny i członkostwa w kadrze
(RLS `team_role_is_member`) — czyli trafia tam dokładnie ten, kto dostał push.
Test `lib/powiadomienia-tresci.test.ts` pilnuje, że trasa nadal istnieje.

## 2. Co poprawiono w kodzie (commit 75a7c23)

| Problem | Rozwiązanie |
| --- | --- |
| `/demo` loguje wszystkich na **jedno** konto (`lib/demo.ts`), więc subskrypcja zebrana na demo wysyłałaby cudze zgłoszenia na prywatny telefon | `kontoDemo()` w `lib/powiadomienia-akcje.ts` blokuje `zapiszSubskrypcje` i test; karta w `/ustawienia` pokazuje wtedy wyjaśnienie (`blokada`), bez martwego przycisku |
| Jeden tag `nieobecnosc-zgloszona` zastępował poprzednie powiadomienie — trener widział tylko ostatnie zgłoszenie | `tagNieobecnosci(zawodnikId, dataOd)` w `lib/powiadomienia-tresci.ts` (+ testy) |
| `await powiadomKadreOZgloszeniu(...)` blokował odpowiedź dla rodzica | `after()` z `next/server` — deklaracja jest w bazie, push leci po odpowiedzi |
| Karta obiecywała e-mail („zobaczysz w aplikacji i e-mailem”), a `lib/email.ts` nie ma **żadnego** wywołania | usunięta gałąź `emailWlaczony`; `.env.example` mówi wprost, że Resend jest nieużywany |
| Panel rodzica pokazywał przełącznik, który nic nie robił (push dostaje kadra) | karta z wyjaśnieniem w `/rodzic/ustawienia`, martwa sekcja zdjęta z pulpitu `/rodzic` |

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
| `VAPID_SUBJECT` | brak — działa fallback `mailto:kontakt@talentapp.pl` z `lib/push.ts`; dodaj, gdy będzie prawdziwa skrzynka do zgłoszeń nadużyć | `vercel env add VAPID_SUBJECT --environment production` |
| Kod na produkcji | **aktualny** — deployment `talent-nk34lyrm2-alexkey185-7970.vercel.app` (`dpl_HdiJ9xZ5FCkUCkAxSFeRHSAzcaCP`) z commita `8578cd2`, alias `www.talentapp.pl`; zawiera poprawki `75a7c23` i zmianę celu kliknięcia | `vercel inspect https://www.talentapp.pl`, `curl -I /kalendarz/1/obecnosc` → 307 na `/auth/login` |

Uwaga: w koncie są dwa projekty, `talent` (produkcja, `www.talentapp.pl`)
i `talent-v2` (ostatni deployment 53 dni temu). Zmienne dodawano tylko do
`talent` — nie linkuj repo do `talent-v2`.

## 4. Co zostało do zrobienia

Konfiguracja jest gotowa, kod wdrożony. Zostały testy na sprzęcie i dwie decyzje.

Zrobione:
1. ~~**Wdróż nowy kod na produkcję.**~~ `vercel --prod` z `8578cd2` →
   `talent-nk34lyrm2-alexkey185-7970.vercel.app`, alias `www.talentapp.pl`,
   status Ready. Push do `main` **nadal nie uruchamia builda** — każdy deploy
   to ręczne `vercel --prod` (nie klikaj „Redeploy” na starym wdrożeniu,
   bo przebuduje stary commit).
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
   prowadzić na `/kalendarz/{id}/obecnosc`), „Wyłącz”.
5. **Opcjonalnie `VAPID_SUBJECT`**, gdy będzie prawdziwa skrzynka do zgłoszeń
   nadużyć:
   ```
   vercel env add VAPID_SUBJECT --environment production --value "mailto:adres@talentapp.pl" --yes
   ```
   Bez tego `lib/push.ts` używa fallbacku `mailto:kontakt@talentapp.pl`.

## 5. Weryfikacja na urządzeniach

| Urządzenie | Co sprawdzić |
| --- | --- |
| desktop (Chrome/Edge/Firefox) | „Włącz powiadomienia” → „Wyślij test” → alert systemowy; klik przenosi na `/` |
| Android Chrome | push dociera przy zamkniętej aplikacji; po restarcie telefonu nadal działa |
| iPhone (iOS 16.4+) | najpierw „Dodaj do ekranu początkowego”, potem karta w `/ustawienia`; bez instalacji karta pokazuje instrukcję |
| trener (całość) | rodzic zgłasza nieobecność → push „Zgłoszona nieobecność: …”; drugie zgłoszenie **innego** dziecka nie kasuje pierwszego |
| baza | po wysyłce `last_used_at` w `push_subscriptions` jest świeży |
| sprzątanie | „Wyłącz” usuwa wiersz; martwy endpoint (404/410) też jest usuwany przez `lib/push.ts` |

```sql
select user_id, created_at, last_used_at, user_agent
from public.push_subscriptions
order by created_at desc
limit 20;
```

## 6. Rollback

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
| `pushsubscriptionchange` w `public/sw.js` | brak handlera | **zostawić jak jest**: Chrome nie odpala tego zdarzenia, więc handler pomoże mniejszości (Firefox/Safari), a kosztuje nowy route API i obsługę braku sesji w SW. Odzyskanie: serwer usuwa martwy endpoint, karta w `/ustawienia` wraca do „Wyłączone” i wystarczy jedno kliknięcie |
| `panel_odczyty` (tabela + typy, zero użyć) | martwa od początku | drop osobną migracją **po** potwierdzeniu, że nie wróci funkcja „nowości w panelu”; dropu nie da się cofnąć |
| ikona `badge` | `public/icon-192.png` (kolorowa, 192 px) | potrzebna osobna grafika ~72 px, monochromatyczna (sylwetka dzwonka na przezroczystym tle); do dostarczenia plikiem |
| e-mail jako kanał zapasowy | `lib/email.ts` bez importera | albo podłączyć `wyslijEmail()` przy zgłoszeniu, albo usunąć moduł — dziś UI nie obiecuje maili |
