import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { getDruzyny } from '@/lib/druzyny';
import { getDzisISO } from '@/lib/dates';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getErrorMessage } from '@/lib/errors';
import { pobierzRaportKlubu } from '@/lib/klub-serwer';
import {
  csvRaportu,
  druzynyZarzadzane,
  normalizujOkresRaportu,
  normalizujRodzajRaportu,
} from '@/lib/klub';

/**
 * Raporty klubu: `format=csv` (pobranie pliku) albo `format=json` (podgląd
 * na żywo w zakładce `Raporty`).
 *
 * Autoryzacja jest podwójna: sesja użytkownika (`getAuthUser`), a potem
 * weryfikacja, że wybrana drużyna należy do drużyn, w których użytkownik jest
 * właścicielem albo `adminem` (`druzynyZarzadzane`). Sama baza i tak nie odda
 * danych obcej drużyny (RLS + `team_role_is_member`), ale jawne 403 daje
 * czytelny błąd zamiast pustej tabeli. Limit chroni przed pętlą zapytań.
 */
export async function GET(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: 'Brak autoryzacji.' }, { status: 401 });
  }

  const druzyny = await getDruzyny();
  const zarzadzane = druzynyZarzadzane(druzyny);
  if (zarzadzane.length === 0) {
    return NextResponse.json({ error: 'Brak uprawnień kierownika klubu.' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const druzynaParam = searchParams.get('druzyna');
  let druzynaId: string | null = null;
  if (druzynaParam && druzynaParam !== 'wszystkie') {
    if (!zarzadzane.some((druzyna) => druzyna.id === druzynaParam)) {
      return NextResponse.json(
        { error: 'Brak dostępu do wybranej drużyny.' },
        { status: 403 },
      );
    }
    druzynaId = druzynaParam;
  }

  const okres = normalizujOkresRaportu(searchParams.get('okres'));
  const miesiac = searchParams.get('miesiac');
  const rodzaj = normalizujRodzajRaportu(searchParams.get('rodzaj'));

  try {
    if (format === 'csv') {
      await enforceRateLimit(`user:${user.id}`, 'klubRaportCsv', 30, 3600);
    } else {
      // Podgląd odświeża się przy każdej zmianie filtra (debounce po stronie
      // klienta), więc limit jest hojniejszy niż przy pojedynczym pobraniu CSV.
      await enforceRateLimit(`user:${user.id}`, 'klubRaportPodglad', 300, 600);
    }
  } catch (blad) {
    return NextResponse.json(
      { error: blad instanceof Error ? blad.message : 'Za dużo operacji.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const dzis = getDzisISO();
    const raport = await pobierzRaportKlubu({
      druzyny: zarzadzane,
      druzynaId,
      okres,
      miesiac,
      rodzaj,
      dzis,
    });

    if (format === 'csv') {
      return new NextResponse(csvRaportu(raport.tabela), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="raport-${rodzaj}-${dzis}.csv"`,
          // Raport zawiera dane osobowe zawodników — bez cache.
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json(
      {
        rodzaj: raport.rodzaj,
        etykietaOkresu: raport.etykietaOkresu,
        naglowki: raport.tabela.naglowki,
        wiersze: raport.tabela.wiersze,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (blad) {
    console.error('[api/klub/raport]', blad);
    return NextResponse.json(
      { error: getErrorMessage(blad) },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
