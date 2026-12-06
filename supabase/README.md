# Migracje bazy (Supabase)

Folder `migrations/` to **jedyne** źródło prawdy o schemacie. Aplikacja nie
tworzy tabel „z kodu", a zmiany w bazie robi się plikami SQL — inaczej nowy
środowisko (lokalne, preview, nowy projekt Supabase) nie da się odtworzyć.

## Co jest w środku

| Plik | Rola |
| --- | --- |
| `20261026110026_init_schema.sql` | **Baseline** — pełny schemat `public` z produkcyjnego `pg_dump` (7 tabel, 20 polityk RLS, 24 indeksy, bez danych). |
| `20261026191549_storage_policies.sql` | Polityki Storage dla bucketu `club-logos` (idempotentne, `DROP POLICY IF EXISTS` przed `CREATE`). |
| `20261204152000_team_roles_invites_demo.sql` | Role w drużynie, zaproszenia, dane demo. |
| `20261204205400_team_manager_invites.sql` | Doprecyzowanie uprawnień managerów. |
| `20261206120000_parent_module.sql` | Moduł rodzica (F0): `zawodnik_opiekunowie`, `zgloszenia_nieobecnosci`, rola `rodzic` w zaproszeniach, funkcje `is_parent_of` / `parent_has_team` / `is_player_team_coach` i wąskie polityki `*_parent` (rodzic widzi tylko swoje dzieci). |
| `20261206130000_druzyna_czlonkowie_unique_fix.sql` | Naprawa brakujących `UNIQUE`/`CHECK` na `druzyna_czlonkowie` i `zawodnik_opiekunowie`. Bez nich `accept_team_invite` pada na `ON CONFLICT ON CONSTRAINT … does not exist` (42704) i „Połącz z kontem dziecka" nie działa. Idempotentna. |

Migracje `20261206120000` i `20261206130000` są już zaaplikowane na obecnej bazie —
fakt istnienia constraintów sprawdzisz zapytaniem z komentarza na końcu pliku
`…_unique_fix.sql` (w SQL Editorze). Aplikacja **nie** obchodzi już brakującego
constraintu w kodzie: dostajesz wtedy komunikat o niespójnej bazie.

Baseline powstał z `pg_dump --schema public` i został znormalizowany:
usunięto meta-komendy psql `\restrict` / `\unrestrict`, które dokłada pg_dump
17.11 (chronią przed injection przy `psql -f`). Supabase CLI wykonuje migracje
przez `pgx`, a nie `psql`, więc taka linia kończyła się błędem składni i
wywalała `supabase db push` na czystym projekcie.

**Czego tu celowo nie ma:** dumpów schematów platformowych (`storage`, `auth`,
`realtime`). Zarządza nimi Supabase — wklejenie ich do migracji nadpisuje
obiekty platformy i psuje aktualizacje. W repo były dwa takie pliki po
102 KB (cały schemat `storage` + luźne polityki `USING (true)`); zostały
usunięte, a polityki, które naprawdę są nasze, siedzą w
`20261026191549_storage_policies.sql`.

## Praca lokalna

```bash
npm run db:local:reset   # supabase db reset → migracje + seed od zera
```

`db reset` musi przechodzić na pustej bazie — to jest test, czy migracje są
kompletne.

## Nowa zmiana w bazie

```bash
npx supabase migration new nazwa_zmiany
# edytujesz wygenerowany plik i commitujesz razem z kodem, który z niego korzysta
```

Zasady, które oszczędzają krwi:

- pisz **idempotentnie** (`CREATE TABLE IF NOT EXISTS`, `DROP POLICY IF EXISTS`
  przed `CREATE POLICY`, `CREATE OR REPLACE FUNCTION`), bo migracja może
  zostać uruchomiona na bazie, która już te obiekty ma;
- każdą zmianę uprawnień rób politykami RLS, nie `GRANT`-ami „na skróty";
- nie edytuj plików już zaaplikowanych na produkcji — dodawaj nowe;
- nie wklejaj outputu `pg_dump` bez obróbki (patrz wyżej: `\restrict`).

## Podłączenie istniejącej (produkcyjnej) bazy

Baseline opisuje stan bazy produkcyjnej z 2026-10-26. Jeśli produkcja **już**
ma te obiekty, nie wolno ich tworzyć drugi raz — historię migracji trzeba
oznaczyć jako zaaplikowaną:

```bash
npx supabase link --project-ref <ref>
npx supabase migration list                     # porównanie lokalnie ↔ zdalnie
npx supabase migration repair --status applied 20261026110026 20261026191549
```

Dopiero potem `npx supabase db push` wgrywa tylko brakujące migracje.

Gdyby okazało się, że produkcja rozjechała się z repo (zmiany robione ręcznie
w dashboardzie), jedynym pewnym sposobem jest ponowny dump i podmiana
baseline'u:

```bash
npx supabase db dump --schema public -f supabase/migrations/<timestamp>_baseline.sql
# następnie: usuń \restrict/\unrestrict, dodaj nagłówek, `migration repair --status applied`
```

Do wykonania tej komendy potrzebne jest hasło bazy (`supabase login` +
hasło projektu) — dlatego nie zrobiono tego automatycznie w repo.
