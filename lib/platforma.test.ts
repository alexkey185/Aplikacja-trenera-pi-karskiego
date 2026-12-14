import { describe, expect, it } from 'vitest';
import {
  COOKIE_URZADZENIA,
  czyPlatformaMobilna,
  wykryjPlatforme,
} from './platforma';

/**
 * Wykrywanie platformy jest wspólne dla `proxy.ts` (cookie `device`) i UI
 * instalacji PWA (`lib/instalacja.ts`). Test pilnuje trzech wariantów, bo
 * `mobile` rozjechałoby wybór widoku Android vs iOS.
 */

const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const UA_IPAD_STARSZY =
  'Mozilla/5.0 (iPad; CPU OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1';
const UA_IPAD_NOWY =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const UA_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

describe('wykryjPlatforme', () => {
  it('rozpoznaje iPhone i iPada jako iOS, a Androida osobno', () => {
    expect(wykryjPlatforme(UA_IPHONE)).toBe('ios');
    expect(wykryjPlatforme(UA_IPAD_STARSZY)).toBe('ios');
    expect(wykryjPlatforme(UA_ANDROID)).toBe('android');
  });

  it('nowego iPada odróżnia od Maca po punktach dotyku', () => {
    expect(wykryjPlatforme(UA_IPAD_NOWY, 5)).toBe('ios');
    expect(wykryjPlatforme(UA_IPAD_NOWY, 0)).toBe('desktop');
    expect(wykryjPlatforme(UA_MAC, 0)).toBe('desktop');
  });

  it('desktop i puste UA zostają desktopem, a inne mobilne UA — Androidem', () => {
    expect(wykryjPlatforme(UA_WINDOWS)).toBe('desktop');
    expect(wykryjPlatforme('')).toBe('desktop');
    expect(wykryjPlatforme('Mozilla/5.0 (Linux; Android 13) Mobile')).toBe('android');
    expect(wykryjPlatforme('Mozilla/5.0 (Windows Phone 10.0; Mobile)')).toBe('android');
  });

  it('czyPlatformaMobilna odcina desktop od obu telefonów', () => {
    expect(czyPlatformaMobilna('android')).toBe(true);
    expect(czyPlatformaMobilna('ios')).toBe(true);
    expect(czyPlatformaMobilna('desktop')).toBe(false);
  });

  it('cookie platformy ma jedną nazwę używaną przez proxy i SSR', () => {
    expect(COOKIE_URZADZENIA).toBe('device');
  });
});
