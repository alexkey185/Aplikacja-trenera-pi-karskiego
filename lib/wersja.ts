import pkg from '../package.json';

/**
 * Opis wersji w stopce Ustawień (UX).
 *
 * Trener i rodzic nie mają ekranu „o aplikacji”, a po zgłoszeniu błędu
 * pierwsze pytanie brzmi „która to wersja?”. Stopka pokazuje numer
 * z `package.json` i — na Vercelu — skrót commita, czyli dokładnie ten
 * build, który użytkownik widzi. Lokalnie (i w podglądach bez zmiennej)
 * zostaje sam numer: `v0.1.0`.
 *
 * Siedem znaków, bo tyle wystarcza do odróżnienia buildów i tyle pokazuje
 * Vercel w swojej liście deploymentów.
 */
export function opisWersji(env: Record<string, string | undefined> = process.env): string {
  // `VERCEL_GIT_COMMIT_SHA` ustawia Vercel **tylko** dla buildów z integracji
  // z Gitem. Produkcję wdraża workflow przez CLI (`vercel deploy --prod`), więc
  // w tym buildzie zmienna nie istnieje i stopka pokazywałaby samo `v0.1.0` —
  // czyli akurat tam, gdzie użytkownik zgłasza błąd, nie dałoby się ustalić
  // builda. Dlatego workflow przekazuje commit jako `APP_COMMIT_SHA`
  // (`--build-env`), a ta funkcja bierze pierwsze niepuste źródło.
  const sha = [env.VERCEL_GIT_COMMIT_SHA, env.APP_COMMIT_SHA]
    .map((wartosc) => wartosc?.trim())
    .find((wartosc) => wartosc);
  const commit = (sha ?? '').slice(0, 7);
  return commit ? `v${pkg.version} · ${commit}` : `v${pkg.version}`;
}
