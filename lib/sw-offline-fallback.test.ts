import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sw = () => readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8');

describe('service worker: nawigacja bez sieci', () => {
  it('pre-cache’uje statyczną stronę /offline', () => {
    const kod = sw();
    const start = kod.indexOf('const PRECACHE_ASSETS');
    const lista = kod.slice(start, kod.indexOf('];', start));
    expect(lista).toContain("'/offline'");
  });

  it('obsługuje nawigację także bez Navigation Preload i ma fallback', () => {
    const kod = sw();
    const start = kod.indexOf("if (request.mode === 'navigate')");
    const blok = kod.slice(start, kod.indexOf('if (request.headers', start));

    // Wcześniej `if (!preload) return;` oddawał nawigację przeglądarce —
    // offline kończył się `chrome-error://chromewebdata/`.
    expect(blok).not.toContain('if (!preload) return;');
    expect(blok).toContain('pobierzDokument(request)');
    expect(blok).toContain('offlineFallback()');
  });

  it('fallback najpierw próbuje cache /offline, potem minimalny HTML', () => {
    const kod = sw();
    const start = kod.indexOf('async function offlineFallback()');
    const cialo = kod.slice(start, kod.indexOf("\n}", start));

    expect(cialo).toContain("cache.match('/offline'");
    expect(cialo).toContain('new Response(');
    expect(cialo).toContain('Brak połączenia');
  });
});
