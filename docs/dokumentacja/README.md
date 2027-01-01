# Dokumentacja aplikacji Talent

Talent (`moj-trener`) to aplikacja webowa/PWA dla trenerów piłki nożnej: prowadzenie
drużyn i kadry, planowanie treningów i meczów, zapisywanie obecności, statystyki
frekwencji, wyniki sezonu oraz osobny panel rodzica z deklaracjami obecności
i powiadomieniami push.

Dokumentacja opisuje **stan kodu z commita `8d6c1c9`** (2026-12-08) i jest
podzielona tematycznie. Każdy dział można czytać osobno; indeks poniżej mówi,
gdzie szukać konkretnej informacji.

## Mapa dokumentacji

| Dokument | Co zawiera | Czytaj, gdy… |
| --- | --- | --- |
| [01 — Architektura](01-architektura.md) | stack, warstwy, grupy tras, przepływ żądania, uwierzytelnianie i autoryzacja, motyw, PWA | chcesz zrozumieć, jak aplikacja jest zbudowana |
| [02 — Konfiguracja i uruchomienie](02-konfiguracja-i-uruchomienie.md) | wymagania, zmienne środowiskowe, skrypty npm, Supabase lokalnie i w chmurze, pierwsze uruchomienie | stawiasz projekt na nowej maszynie |
| [03 — Model danych](03-model-danych.md) | wszystkie tabele, kolumny, ograniczenia, RLS, funkcje RPC, migracje | dotykasz bazy albo piszesz migrację |
| [04 — Trasy i funkcje](04-trasy-i-funkcje.md) | pełna mapa tras i opis funkcji dla trenera, rodzica i gościa | szukasz, gdzie co jest w UI |
| [05 — API, akcje serwerowe i przepływy](05-api-akcje-i-przeplywy.md) | inwentarz Server Actions, route handlerów, limity, przepływy krok po kroku | dodajesz endpoint albo zmieniasz zapis danych |
| [06 — Biblioteki, komponenty i konwencje](06-biblioteki-komponenty-konwencje.md) | opis `lib/`, katalog komponentów, zasady nazewnictwa i stylu | piszesz nowy moduł lub ekran |
| [07 — Testy i bramki jakości](07-testy-i-jakosc.md) | Vitest, Playwright, CI, budżet bundla, checklista przed PR | boisz się, że coś zepsujesz |
| [08 — Wdrożenie i eksploatacja](08-wdrozenie-i-eksploatacja.md) | Vercel, GitHub Actions, migracje produkcyjne, push, Sentry, rollback | wypuszczasz zmianę na produkcję |
| [09 — Znane rozbieżności i ryzyka](09-znane-rozbieznosci.md) | miejsca, gdzie kod, migracje i starsze notatki się nie zgadzają | robisz audyt albo porządek w repo |

Dokumenty historyczne (nie są częścią tego zestawu, ale wciąż przydatne):
[`docs/wdrozenie-push.md`](../wdrozenie-push.md) — plan wdrożenia push i diagnostyka,
[`docs/notatka-2026-12-06.md`](../notatka-2026-12-06.md) — łańcuchy wpływu zmian,
[`supabase/README.md`](../../supabase/README.md) — zasady pracy z migracjami.
Dla trenera (nie dewelopera) jest osobny
[samouczek w PDF](../samouczek-trenera.pdf) — 12 rozdziałów, od zakładania konta do checklisty
pierwszego tygodnia; źródło HTML leży obok (`docs/samouczek-trenera.html`), a PDF generuje
`node scripts/samouczek-pdf.mjs`.

## W skrócie

| Element | Wartość |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Webpack), React 19, TypeScript 5.7 (`strict`) |
| Backend | Supabase: PostgreSQL 17, Auth, Storage (`club-logos`), RLS |
| Styl | Tailwind CSS 4 + semantyczne tokeny motywu w `app/globals.css` |
| Walidacja | Zod 4 (`lib/schemas.ts`) |
| Powiadomienia | Web Push (`web-push`, VAPID) + service worker `public/sw.js` |
| Monitoring | Sentry (opcjonalny, startuje z `NEXT_PUBLIC_SENTRY_DSN`) |
| Hosting | Vercel, region `fra1`, crony `0 4 * * *` (demo) i `30 4 * * *` (retencja zaproszeń) |
| Testy | Vitest — 109 plików / 1249 testów; Playwright — 20 specyfikacji |
| Node | 24.x |

## Szybki start

```powershell
npm install
copy .env.example .env.local   # uzupełnij NEXT_PUBLIC_SUPABASE_URL i NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm run dev                    # http://localhost:3000
```

Minimalny zestaw do uruchomienia to dwie zmienne publiczne Supabase. Reszta
(service role, push, Sentry, cron) jest opcjonalna — bez niej aplikacja działa,
tylko bez demo, powiadomień i raportowania błędów. Szczegóły:
[02 — Konfiguracja](02-konfiguracja-i-uruchomienie.md).

## Jak utrzymywać dokumentację

1. Zmiana trasy lub formularza → aktualizuj [04](04-trasy-i-funkcje.md).
2. Nowa akcja serwerowa / endpoint → aktualizuj [05](05-api-akcje-i-przeplywy.md).
3. Nowa tabela, kolumna, polityka RLS → migracja **i** [03](03-model-danych.md).
4. Nowy moduł w `lib/` lub komponent współdzielony → [06](06-biblioteki-komponenty-konwencje.md).
5. Nowa bramka CI lub skrypt → [07](07-testy-i-jakosc.md) i [02](02-konfiguracja-i-uruchomienie.md).
6. Nowa zmienna środowiskowa → `.env.example`, Vercel **oraz** [02](02-konfiguracja-i-uruchomienie.md).
