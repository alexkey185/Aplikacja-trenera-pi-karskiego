import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Strażnik bypassu tras autoryzacji w service workerze.
 *
 * Incydent: po kliknięciu linku z maila `/auth/confirm` przechodziło przez
 * Navigation Preload, a w logach Supabase Auth pojawiały się dwa
 * `POST /verify` w tej samej sekundzie (`200`, potem
 * `403 One-time token not found`). `/auth/*` i `/zaproszenia/*` muszą iść
 * prosto do sieci — bez `respondWith`, cache i preloadu.
 */

const KORZEN = process.cwd();
const sw = () => readFileSync(join(KORZEN, 'public', 'sw.js'), 'utf8');

function bezKomentarzy(zrodlo: string): string {
  return zrodlo.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

describe('service worker: /auth i /zaproszenia poza workerem', () => {
  it('bypass stoi na początku fetch, przed blokiem /start i jakimkolwiek respondWith', () => {
    const kod = bezKomentarzy(sw());
    const startFetch = kod.indexOf("self.addEventListener('fetch'");
    expect(startFetch, 'brak handlera fetch w sw.js').toBeGreaterThan(-1);

    const bypass = kod.indexOf("url.pathname.startsWith('/auth/')", startFetch);
    const zaproszenia = kod.indexOf(
      "url.pathname.startsWith('/zaproszenia/')",
      startFetch,
    );
    const blokStartu = kod.indexOf("if (url.pathname === '/start')", startFetch);
    const sprawdzenieMetody = kod.indexOf("request.method !== 'GET'", startFetch);

    expect(bypass).toBeGreaterThan(-1);
    expect(zaproszenia).toBeGreaterThan(-1);
    expect(sprawdzenieMetody).toBeGreaterThan(bypass);
    expect(blokStartu).toBeGreaterThan(bypass);

    // Metody inne niż GET (m.in. `POST /auth/confirm/verify`) wychodzą z
    // handlera gołym `return` — przed blokiem `/start`, preloadem i cache.
    expect(kod.slice(sprawdzenieMetody, sprawdzenieMetody + 80)).toContain('return;');
    expect(sprawdzenieMetody).toBeLessThan(blokStartu);

    // Przed bypassem nie ma jeszcze żadnej obsługi żądania (preload/respondWith/cache).
    const przedBypassem = kod.slice(startFetch, bypass);
    expect(przedBypassem).not.toContain('preloadResponse');
    expect(przedBypassem).not.toContain('respondWith');
    expect(przedBypassem).not.toContain('caches');
  });

  it('bypass kończy się gołym return bez respondWith (przeglądarka jak bez workera)', () => {
    const kod = bezKomentarzy(sw());
    const startFetch = kod.indexOf("self.addEventListener('fetch'");
    const odBypassu = kod.slice(
      kod.indexOf("url.pathname.startsWith('/auth/')", startFetch),
    );
    const blok = odBypassu.slice(0, odBypassu.indexOf('}') + 1);

    expect(blok).toContain('return;');
    expect(blok).not.toContain('respondWith');
    expect(blok).not.toContain('caches');
  });

  it('nie pre-cache’uje żadnej trasy autoryzacji ani zaproszenia', () => {
    const kod = bezKomentarzy(sw());
    const start = kod.indexOf('const PRECACHE_ASSETS');
    const lista = kod.slice(start, kod.indexOf('];', start));

    expect(lista).not.toContain('/auth');
    expect(lista).not.toContain('/zaproszenia');
  });

  it('CACHE_NAME podbite do v21, żeby telefony pobrały ciemne ikony i manifest', () => {
    expect(sw()).toMatch(/CACHE_NAME = 'talent-static-v21'/);
    const wersja = Number(sw().match(/CACHE_NAME = 'talent-static-v(\d+)'/)?.[1]);
    expect(wersja).toBeGreaterThanOrEqual(21);
  });
});
