import { opisWersji } from '@/lib/wersja';

/**
 * Stopka z wersją aplikacji na dole Ustawień.
 *
 * Po zgłoszeniu błędu pierwsze pytanie brzmi „która to wersja?” — dotąd
 * odpowiedź wymagała wejścia w repozytorium. Stopka pokazuje numer
 * z `package.json` i skrót commita builda (na Vercelu), więc trener i rodzic
 * mogą go po prostu przeczytać z ekranu.
 *
 * Komponent jest serwerowy (czyta `process.env` przy renderze), ale nie ma
 * w nim nic wrażliwego — publiczny numer wersji i skrót commita to standard
 * w stopkach aplikacji.
 */
export function WersjaAplikacji() {
  return (
    <p className="pt-2 text-center text-[11px] font-medium tabular-nums text-fg-faint">
      Wersja {opisWersji()}
    </p>
  );
}
