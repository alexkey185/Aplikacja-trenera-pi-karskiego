import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik kosztu `requireTeamRole` (N3).
 *
 * Ta funkcja stoi na początku każdej mutacji w drużynie (edycja drużyny,
 * zaproszenia, logo, opiekunowie), więc każde jej żądanie HTTP to opóźnienie
 * widoczne w kliknięciu trenera na boisku. Wcześniej płaciła trzy:
 * `auth.getUser()` (round-trip do Supabase) i dwa zapytania do bazy, z których
 * drugie czekało na pierwsze.
 *
 * Test czyta źródło — vitest chodzi bez bazy i bez sesji.
 */

const zrodlo = readFileSync(join('lib', 'auth-utils.ts'), 'utf8');

/**
 * Źródło bez komentarzy — komentarz w tym pliku tłumaczy, czego w kodzie NIE ma
 * („…a nie z `supabase.auth.getUser()`”), więc naiwna asercja łapałaby sam opis.
 */
const kod = zrodlo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('requireTeamRole', () => {
  it('bierze tożsamość z lokalnie zweryfikowanego JWT, nie z `getUser()`', () => {
    expect(kod).toContain('getAuthUser()');
    expect(kod).not.toContain('auth.getUser()');
  });

  it('sprawdza właściciela i członkostwo równolegle, nie kaskadą', () => {
    expect(kod).toContain('Promise.all');
    // Oba zapytania muszą siedzieć w TYM SAMYM `Promise.all`, a nie w dwóch
    // kolejnych `await`.
    const rownolegle = kod.slice(kod.indexOf('Promise.all'));
    expect(rownolegle).toContain("from('druzyny')");
    expect(rownolegle).toContain("from('druzyna_czlonkowie')");
  });

  it('właściciel drużyny nadal jest adminem, a rola z członkostwa wystarcza', () => {
    expect(kod).toContain("team.user_id === user.id ? 'admin' : null");
    expect(kod).toContain("membership?.rola === 'admin' || membership?.rola === 'trener'");
    expect(kod).toContain('allowedRoles.includes(rola)');
  });
});
