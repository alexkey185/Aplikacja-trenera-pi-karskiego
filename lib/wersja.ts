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
  const commit = (env.VERCEL_GIT_COMMIT_SHA ?? '').trim().slice(0, 7);
  return commit ? `v${pkg.version} · ${commit}` : `v${pkg.version}`;
}
