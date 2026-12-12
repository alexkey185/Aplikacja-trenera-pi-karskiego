import { describe, expect, it } from 'vitest';
import { czyEndpointPushDozwolony } from './push-endpoint';

/**
 * Strażnik S1: endpoint z przeglądarki trafia do `webpush.sendNotification()`
 * po stronie serwera, więc jego host musi należeć do znanej usługi push.
 * Test trzyma obie strony: prawdziwe endpointy przechodzą, a wszystko, co
 * wygląda podobnie (`evilnotify.windows.com`, `@evil.example`), nie.
 */

const PRAWDZIWE = [
  // Chrome / Edge (FCM)
  'https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91bF',
  // Chrome na Androidzie
  'https://p9-bk7t0b1a2c3d4e5f6.serviceworker.google.com/chrome/1/abc',
  // Firefox (desktop i Android)
  'https://updates.push.services.mozilla.com/wpush/v2/gAAAAA',
  'https://xyz.push.services.mozilla.com/wpush/v2/gAAAAA',
  // Edge / Chrome na Windows (WNS)
  'https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB',
  // Safari (macOS 13+ i iOS 16.4+)
  'https://web.push.apple.com/QF9sYzEyMw',
  'https://web.push.apple.com./QF9sYzEyMw',
];

const ODRZUCONE = [
  '',
  'nie-url',
  'https://fcm.googleapis.com.evil.example/send/1',
  'https://evilnotify.windows.com/w/?token=1',
  'https://notify.windows.com/w/?token=1',
  'https://fcm.googleapis.com:8443/fcm/send/1',
  'http://fcm.googleapis.com/fcm/send/1',
  'ftp://fcm.googleapis.com/fcm/send/1',
  'https://fcm.googleapis.com@evil.example/fcm/send/1',
  'https://user:haslo@fcm.googleapis.com/fcm/send/1',
  'https://push.services.mozilla.com/wpush/v2/gAAAAA',
  'https://example.com/webpush',
];

describe('czyEndpointPushDozwolony', () => {
  it.each(PRAWDZIWE)('przepuszcza endpoint znanej usługi: %s', (endpoint) => {
    expect(czyEndpointPushDozwolony(endpoint)).toBe(true);
  });

  it.each(ODRZUCONE)('odrzuca endpoint spoza białej listy: %s', (endpoint) => {
    expect(czyEndpointPushDozwolony(endpoint)).toBe(false);
  });

  it('wielkość liter hosta nie ma znaczenia', () => {
    expect(czyEndpointPushDozwolony('HTTPS://FCM.GoogleAPIs.com/fcm/send/1')).toBe(true);
  });
});
