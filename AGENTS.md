<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

> Poniższe zasady są **twarde** i dotyczą każdego agenta pracującego w tym repo.
> `CLAUDE.md` wczytuje ten plik przez `@AGENTS.md`, a `.clinerules` powtarza skrót
> tych reguł — źródłem prawdy jest ten plik.

## 1. Sekrety

- **Nigdy** nie czytaj w całości, nie wypisuj i nie wklejaj wartości z `.env.local`,
  `.env.production*`, `.env.development*`, `.env.*.local` ani sekretów Vercela/GitHuba.
- Wolno wymieniać **wyłącznie nazwy zmiennych** (np. `SUPABASE_SERVICE_ROLE_KEY`),
  nigdy ich wartości — także „do sprawdzenia” i także w podsumowaniu dla użytkownika.
- Wzór z nazwami i komentarzami to `.env.example` (dostępny). Pliki z sekretami
  i kopie `*.bak` blokuje agentowi `.clineignore`.

## 2. Produkcja i wdrożenia (wymagają jawnej zgody)

- `.env.local` i `supabase link` mogą wskazywać **produkcję** (`sufgevfrpxnhlmaerbsy`).
  Zakładaj, że wskazują, dopóki nie masz dowodu, że jest inaczej.
- `supabase db push --linked`, `vercel --prod` oraz `git push` wykonuj **tylko** na
  wyraźne polecenie w bieżącym prompcie. Brak polecenia = brak komendy.
- Przed `supabase db push --linked` zawsze pokaż **dokładną listę plików migracji**
  (`npx supabase db push --dry-run`) i sprawdź `npm run check:migrations:drift`.
- Nigdy nie linkuj ani nie wdrażaj na nieużywany projekt `talent-v2` — wyłącznie `talent`.
- Dwie komendy `supabase` CLI nie mogą iść równolegle (dzielą tymczasową rolę
  `cli_login_postgres` i druga pada na `28P01`). Sekwencyjnie.

## 3. E2E i baza

- **Nigdy** nie uruchamiaj `npm run test:e2e`, gdy `.env.local` wskazuje bazę
  produkcyjną (`sufgevfrpxnhlmaerbsy`) — E2E tworzy i kasuje prawdziwe dane
  (konto trenera, rodzica, drużynę, wydarzenia).
- E2E wolno uruchamiać wyłącznie przeciw **lokalnemu Dockerowi**
  (`npm run dev:local`) albo **dedykowanej bazie stagingowej**.
- Uwaga na `reuseExistingServer: true` w `playwright.config.ts`: jeśli na porcie 3000
  wisi już `npm run dev` wskazujący na chmurę, Playwright go **nie** podmieni i E2E
  pójdzie po produkcyjnej bazie. Zamknij dev server przed `npm run test:e2e`.

## 4. Przed edycją

- Sprawdź `git status` (i `git diff`), żeby nie nadpisać niezacommitowanych zmian
  użytkownika; nie ruszaj plików spoza zakresu zadania.
- Przeczytaj powiązane pliki **i testy** (często strażnik w `lib/*.test.ts`), zanim
  zmienisz zachowanie.
- Gdy zmieniasz API Next.js 16, najpierw sprawdź właściwy przewodnik w
  `node_modules/next/dist/docs/`.
- Nie uruchamiaj dwóch komend `supabase` CLI równolegle.

## 5. Konwencje kodu

- Tokeny motywu wyłącznie z `app/globals.css` — żadnych literalnych kolorów
  w komponentach (`lib/theme-literals.test.ts`).
- `lib/supabase/database.types.ts` zmieniaj wyłącznie przez `npm run types:db`
  (plik jest generowany; ręczna edycja wywala `types:check`).
- Walidacja Zod (`lib/schemas.ts`); nowe Server Actions mają `requireTeamRole`
  i `enforceRateLimit`.
- Czas liczymy w strefie `Europe/Warsaw`.
- Migracje idempotentne; `ON CONFLICT (kolumny)` (nigdy `ON CONFLICT ON CONSTRAINT`);
  `SECURITY DEFINER` z `SET search_path = ''`; po `DROP` + `CREATE` RPC dodaj
  `NOTIFY pgrst, 'reload schema'`.

## 6. Obowiązkowe bramki po zmianie kodu

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run check:budget     # czyta .next/ — musi iść po buildzie
npm run check:migrations
npm run check:rpc
```

Przy zmianach SQL/RPC dodatkowo obowiązkowo:

```bash
npm run db:lint
npm run check:migrations:drift
npm run types:check
```

## 7. Higiena przed zakończeniem

- Przejrzyj `git diff --stat` i własny diff; usuń pliki tymczasowe `.tmp-*`, które
  powstały w trakcie pracy. Nie zostawiaj ich w repo ani w raporcie.

## 8. Dokumentacja (obowiązkowy raport albo aktualizacja)

- Po zmianie zachowania zaktualizuj dotknięte sekcje `README.md` oraz
  `docs/dokumentacja/01–09` zgodnie z `docs/dokumentacja/README.md` — w tym
  liczniki testów i migracji w `docs/dokumentacja/07-testy-i-jakosc.md`.
- Jeśli celowo nie aktualizujesz dokumentacji w danej turze, w raporcie końcowym
  **obowiązkowo** dodaj sekcję „Dokumentacja do aktualizacji” z dokładnymi
  plikami i liniami do poprawy.

## 9. Przejrzystość decyzji (zakaz cichych zmian)

- **Zakaz zmian „przy okazji”.** Nie refaktoruj, nie formatuj, nie zmieniaj
  nazw ani nie poprawiaj kodu sąsiedniego, jeśli nie wynika to wprost z zadania.
  Pliki spoza zakresu zostaw nietknięte, nawet gdy wyglądają źle.
- Co zauważysz obok (martwy kod, literówka, nieaktualny komentarz, dług
  techniczny, niespójny test) — **nie poprawiaj**, tylko wypisz w raporcie
  końcowym w sekcji „Uwagi obok zadania” (plik + linia + jedno zdanie).
- **Sekcja w raporcie końcowym jest obowiązkowa po każdym zadaniu
  programistycznym** (kod, SQL, konfiguracja, dokumentacja): zatytułuj ją
  **„Decyzje podjęte samodzielnie (możesz je zawetować)”** i podaj tabelę
  `Decyzja | Uzasadnienie`. Wpisuj wszystko, czego nie przesądził prompt:
  etykiety i teksty UI, stany domyślne, fallbacki, progi i limity, obsługę
  przypadków brzegowych, kolejność operacji, wybór pliku/miejsca zmiany.
- Jeśli naprawdę nie było żadnej samodzielnej decyzji, napisz dokładnie:
  „Brak — wszystko zgodnie z poleceniem”. Nie pomijaj sekcji.
- Ta sekcja jest osobnym wymogiem od „Dokumentacja do aktualizacji” (§8) —
  raport może mieć obie.

