# Wdrożenie powiadomień push — plan i lista kontrolna

Stan na 2026-12-08. Kod push jest kompletny; brakowało **konfiguracji**
(Vercel + produkcyjna migracja) i dwóch zachowań, które psuły zaufanie do
funkcji (demo i tag). Ten dokument zbiera jedno i drugie, żeby wdrożenie dało
się zrobić jedną serią kroków, bez zaglądania w historię czatu.

## 1. Jak działa łańcuch (skrót)

```
PushToggle (klient)  →  zapiszSubskrypcje / wyslijPowiadomienieTestowe (server action)
    → public.push_subscriptions (RLS: własny user_id)
rodzic: ustawDeklaracje → after() → powiadomKadreOZgloszeniu
    → lib/push.ts (web-push, VAPID) → push service → public/sw.js → klik → /dashboard
```

## 2. Co poprawiono w kodzie (commit 75a7c23)

| Problem | Rozwiązanie |
| --- | --- |
| `/demo` loguje wszystkich na **jedno** konto (`lib/demo.ts`), więc subskrypcja zebrana na demo wysyłałaby cudze zgłoszenia na prywatny telefon | `kontoDemo()` w `lib/powiadomienia-akcje.ts` blokuje `zapiszSubskrypcje` i test; karta w `/ustawienia` pokazuje wtedy wyjaśnienie (`blokada`), bez martwego przycisku |
| Jeden tag `nieobecnosc-zgloszona` zastępował poprzednie powiadomienie — trener widział tylko ostatnie zgłoszenie | `tagNieobecnosci(zawodnikId, dataOd)` w `lib/powiadomienia-tresci.ts` (+ testy) |
| `await powiadomKadreOZgloszeniu(...)` blokował odpowiedź dla rodzica | `after()` z `next/server` — deklaracja jest w bazie, push leci po odpowiedzi |
| Karta obiecywała e-mail („zobaczysz w aplikacji i e-mailem”), a `lib/email.ts` nie ma **żadnego** wywołania | usunięta gałąź `emailWlaczony`; `.env.example` mówi wprost, że Resend jest nieużywany |
| Panel rodzica pokazywał przełącznik, który nic nie robił (push dostaje kadra) | karta z wyjaśnieniem w `/rodzic/ustawienia`, martwa sekcja zdjęta z pulpitu `/rodzic` |

## 3. Czego nie da się zrobić bez dostępów

| Brak | Gdzie | Skutek | Jak sprawdzić po dodaniu |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Vercel → Settings → Environment Variables (Production **i** Preview) | `PushToggle` pokazuje „nie skonfigurowano”, push nie wychodzi | karta w `/ustawienia` ma przycisk „Włącz powiadomienia”, nie sam komunikat |
| Redeploy po dodaniu zmiennych | Vercel | `NEXT_PUBLIC_*` jest wkompilowany w bundle — bez redeployu przeglądarka dalej nie zna klucza | DevTools → Application → Service Workers: subskrypcja pojawia się po kliknięciu |
| `SUPABASE_DB_URL` (sekret GitHub) | repo → Settings → Secrets → Actions | workflow „Migracje DB” nie wjedzie na produkcję | Actions → „Migracje DB” → run zielony |
| Decyzja: czy Preview i Production dzielą **jeden** projekt Supabase | — | jeśli dzielą, **musi** być jedna para VAPID w obu środowiskach; przy dwóch parach subskrypcja z Preview nie zadziała w Production | porównaj `select count(*) from push_subscriptions` po teście w Preview i Production |
| Prawdziwa skrzynka do `VAPID_SUBJECT` | `lib/push.ts` ma fallback `mailto:kontakt@talentapp.pl` | push działa, ale operator (Apple/Google) nie ma jak zgłosić nadużyć | — |

## 4. Kolejność wdrożenia

1. **Migracja na produkcji** — sprawdź, czy stoi:
   ```sql
   select to_regclass('public.push_subscriptions') as tabela;
   ```
   `NULL` → Actions → „Migracje DB” (wymaga `SUPABASE_DB_URL`).
2. **Para VAPID** — jeśli w `.env.local` jej nie ma: `npx web-push generate-vapid-keys`.
   Para jest **stała dla projektu**: ta sama w `.env.local` i w Vercelu.
3. **Vercel → Environment Variables** (Production + Preview + Development):
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
4. **Redeploy** (bez tego krok 3 nie działa w przeglądarce).
5. **Test lokalny** — `npm run dev:local`, `/ustawienia` → „Włącz” → „Wyślij test”.
6. **Test produkcyjny** — lista z sekcji 5.
7. **README** — sekcje o push są już zaktualizowane (zasięg, tag, `after()`).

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
