/**
 * Biała lista adresów usług push (S1).
 *
 * `endpoint` z subskrypcji to zwykły URL, który serwer wywołuje PO SWOJEJ
 * stronie — z podpisanym żądaniem VAPID. Bez sprawdzenia hosta zalogowany
 * użytkownik mógł zapisać `https://cokolwiek.example/...` i kazać naszym
 * funkcjom serwerowym strzelać w dowolny adres (SSRF: skanowanie sieci
 * wewnętrznej, odpytywanie cudzych API, „beacon” z naszej infrastruktury).
 *
 * Dopuszczamy tylko hosty znanych usług push — te, których endpointy
 * naprawdę produkują przeglądarki:
 *
 *  • `fcm.googleapis.com` / `updates.push.services.mozilla.com` — Chrome,
 *    Edge (starsze), Opera i Firefox,
 *  • `*.push.apple.com` — Safari na macOS/iOS (web.apple.com: `/web_push/...`),
 *  • `*.notify.windows.com` — WNS (Edge/Chrome na Windows),
 *  • `*.serviceworker.google.com` — Chrome na Androidzie (`/chrome/...`),
 *  • `*.push.services.mozilla.com` — Firefox na Androidzie,
 *  • `*.pushpad.xyz`, `*.wns2-*.notify.windows.com` mieszczą się w powyższych
 *    sufiksach, więc nie potrzebują osobnych wpisów.
 *
 * Sufiksy zaczynają się od kropki celowo: `'notify.windows.com'` bez kropki
 * przepuściłoby `evilnotify.windows.com`, a z kropką już nie. Hosty są
 * porównywane bez wielkości liter i bez kropki na końcu (FQDN).
 */

/** Pełne nazwy hostów (bez subdomen). */
const HOSTY = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
]);

/**
 * Sufiksy hostów — z wiodącą kropką, bo endpointy tych usług zawsze mają
 * subdomenę (`wns2-par02p.notify.windows.com`, `web.push.apple.com`).
 */
const SUFIKSY = [
  '.notify.windows.com',
  '.push.apple.com',
  '.push.services.mozilla.com',
  '.serviceworker.google.com',
  '.pushpad.xyz',
];

/**
 * Czy endpoint wolno wywołać z serwera.
 *
 * Odrzuca: inny protokół niż HTTPS, port inny niż domyślny, dane logowania
 * w URL (`https://fcm.googleapis.com@evil.example/`) i hosty spoza listy.
 * Samo `new URL()` już normalizuje wielkość liter i procentowanie, więc
 * `https://FCM.GoogleAPIs.com/x` przechodzi, a `https://fcm.googleapis.com.evil.pl`
 * nie.
 */
export function czyEndpointPushDozwolony(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }

  if (url.protocol !== 'https:') return false;
  // Pusty port = domyślny 443; jawny port oznacza usługę, której nie znamy.
  if (url.port !== '') return false;
  if (url.username !== '' || url.password !== '') return false;

  // `hostname` nie ma portu, ale przy FQDN zachowuje końcową kropkę.
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (HOSTY.has(host)) return true;

  return SUFIKSY.some((sufiks) => host.endsWith(sufiks) && host.length > sufiks.length);
}
