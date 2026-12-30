// v21: ikony marki to teraz ciemny kafel z białą literą `t` i zieloną kropką
// (iOS + Android `any`/`maskable`/`monochrome`), a `manifest.json` ma nowy
// wpis `purpose: monochrome`. Ikony i manifest są w pre-cache poniżej, więc
// bez podbicia nazwy cache telefony trzymałyby jasną ikonę z v20.
//
// v20: ikony marki w wariancie C (sygnet `t.` na białym tle) i jasny splash
// (`/start` z sygnetem, `background_color: #ffffff` w manifeście). Ścieżki
// ikon się nie zmieniły, więc bez podbicia nazwy cache telefony odtwarzałyby
// z pre-cache'u starą „tarczę T.” i stary `/start` (bez sygnetu).
//
// v19: ten sam twardy bypass `/auth/*` obejmuje teraz jawnie także powrót
// z Google OAuth (`/auth/callback?code=…`). Jednorazowy `code` PKCE nie może
// przejść przez Navigation Preload ani cache — drugie żądanie po tym samym
// kodzie kończy się `flow_state_not_found`. Podbicie nazwy cache wymusza
// aktywację workera na telefonach, które trzymały jeszcze v18.
//
// v18: bypass `/auth/*` i `/zaproszenia/*` stoi teraz na samym początku
// handlera `fetch` — przed sprawdzaniem metody i jakimkolwiek `preloadResponse`
// albo cache. Podbicie nazwy cache wymusza aktywację poprawionego workera
// również na telefonach, które trzymały jeszcze v17.
//
// v17: nawigacje bez sieci dostają statyczną stronę `/offline` zamiast błędu
// `chrome-error://chromewebdata/`. Wcześniej worker przepuszczał nawigację do
// przeglądarki, gdy nie było Navigation Preload — na Androidzie wyglądało to
// jak zawieszona aplikacja. Podbicie nazwy cache kasuje też wpisy z v16.
//
// v16: trasy `/auth/*` i `/zaproszenia/*` są całkowicie wyłączone z workera
// (patrz `fetch`). Bez tego nawigacja po kliknięciu linku z maila mogła
// przejść przez Navigation Preload i drugi raz odpalić stronę potwierdzenia —
// a jednorazowy token OTP w Supabase Auth kończył się `403 One-time token
// not found` (dwa `POST /verify` w tej samej sekundzie). Podbicie nazwy
// cache kasuje też wpisy z v15 przy aktywacji nowego workera.
//
// v15: cache v14 bywał zatruty payloadem RSC pod kluczem '/start' — iPhone PWA
// po kliknięciu ikony pokazywał surowy lot RSC (`:HL[...]`) zamiast splashu.
// Podbicie nazwy kasuje tamten wpis przy aktywacji nowego workera.
const CACHE_NAME = 'talent-static-v21';
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  // Statyczna strona awaryjna — oddawana, gdy nawigacja nie może dobić do
  // serwera. Nie zawiera danych użytkownika, więc może leżeć w cache na stałe.
  '/offline',
  // UWAGA: nie pre-cache'ujemy /talent-bg.webp — ten obraz jest używany tylko
  // w @media (min-width: 768px), więc na telefonie nie jest nigdy wyświetlany.
  // Przeglądarka pobierze go sama (i tak trafi do cache) dopiero na desktopie.
  //
  // Statyczny fallback startu PWA (/start; manifest startuje z /dashboard).
  // Trzymamy go w cache, żeby stare ikony i linki otwierały aplikację
  // natychmiast, także przy słabym zasięgu.
  // Wordmark nie potrzebuje osobnych plików: `WordmarkTalent` rysuje napis
  // jako SVG w HTML, więc cache'owany `/start` ma go w środku. v12: napis
  // dostał pogrubione krzywe (Inter 900), więc stary HTML z cache musiał
  // zostać unieważniony — inaczej telefon pokazywałby lekką odmianę logo.
  '/start'
];

// Cache'ujemy WYŁĄCZNIE niezmienne pliki statyczne:
// - pliki z /_next/static/ mają hash w nazwie, więc mogą być cache-first na zawsze,
// - obrazki/fonty/ikony zmieniają się rzadko.
// Świadomie NIE cache'ujemy: nawigacji (HTML), payloadów RSC
// (Accept: text/x-component), ścieżek /api/ ani żądań do Supabase — inaczej
// użytkownik zobaczyłby nieświeże dane. Nawigacje przechodzą przez workera,
// ale wyłącznie po to, żeby odebrać Navigation Preload (patrz `fetch`).
const STATIC_PATH_PREFIXES = ['/_next/static/', '/icons/'];
const STATIC_EXTENSIONS = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|mjs)$/i;
/** Statusy, które wolno oddać przeglądarce z `Response.redirect`. */
const PRZEKIEROWANIA = new Set([301, 302, 303, 307, 308]);

function isStaticAsset(url) {
  if (STATIC_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true;
  return STATIC_EXTENSIONS.test(url.pathname);
}

// Instalacja: zapisujemy tylko statyczne pliki.
// ŚWIADOMIE bez skipWaiting() — nowa wersja czeka, aż użytkownik kliknie
// "Odśwież" w toaście (ServiceWorkerRegister wysyła wtedy SKIP_WAITING),
// dzięki czemu nie przeładowujemy aplikacji w środku pracy.
// Przy pierwszej instalacji nie ma aktywnego workera, więc aktywacja
// następuje od razu — bez przeładowania strony.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
});

// Aktywacja nowej wersji wyłącznie na żądanie użytkownika.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Aktywacja: włączenie Navigation Preload + czyszczenie starych wersji.
//
// Preload sprawia, że dokument leci do serwera RÓWNOLEGLE z wybudzaniem tego
// workera. Bez niego telefon po dłuższym uśpieniu najpierw wskrzesza SW,
// a dopiero potem wysyła żądanie nawigacji — na boisku, przy jednej kresce
// zasięgu, to setki milisekund patrzenia w splash.
//
// Wszystko jest w jednym `waitUntil`: gdyby aktywacja skończyła się przed
// `enable()`, przeglądarka mogła ubić workera w połowie włączania i preload
// nigdy by nie ruszył.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Safari < 16.4 nie ma tego API — wtedy nie ma czego włączać,
      // a `fetch` niżej działa dokładnie tak, jak przed zmianą.
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          // Wyłączone przez przeglądarkę albo politykę — nie blokujemy
          // aktywacji, bo stracilibyśmy też czyszczenie cache.
        }
      }

      const keys = await caches.keys();
      await Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : undefined)));
      await self.clients.claim();
    })()
  );
});

/**
 * Dokument pobrany przez workera — wtedy, gdy preload nie dowiózł odpowiedzi
 * (reject albo pusta odpowiedź: brak sieci, starsza implementacja API).
 *
 * Nawigacja ma `redirect: 'manual'`, a `opaqueredirect` nie wolno oddać
 * z `respondWith` (przeglądarka pokazałaby błąd sieci). W aplikacji
 * przekierowania to normalna ścieżka: `/dashboard` → `/rodzic` dla opiekuna
 * i → `/auth/login` bez sesji. Dlatego pytamy o `manual`, żeby odczytać
 * `Location`, i oddajemy przeglądarce prawdziwe 3xx — ona zrobi nawigację
 * na właściwy adres (bez tego pod `/dashboard` wyrenderowałaby się treść
 * `/rodzic`, czyli zły URL, zły stan routera i historii).
 */
async function pobierzDokument(request) {
  const bezPodazania = await fetch(new Request(request, { redirect: 'manual' }));

  // Tylko prawdziwe przekierowania: `Response.redirect` rzuca dla każdego
  // innego 3xx (np. 304 po odświeżeniu strony), a wyjątek w `respondWith`
  // kończy się błędem sieci zamiast strony.
  if (PRZEKIEROWANIA.has(bezPodazania.status)) {
    const cel = bezPodazania.headers.get('location');
    if (cel) return Response.redirect(new URL(cel, request.url).href, bezPodazania.status);
  }

  // Starsze implementacje chowają nagłówki 3xx za odpowiedzią opaque.
  // Wtedy nie da się odczytać `Location`, więc pobieramy z `follow`
  // i przekierowanie (jeśli było) oddajemy przeglądarce jawnie.
  if (bezPodazania.type !== 'opaqueredirect') return bezPodazania;

  const poPodazaniu = await fetch(new Request(request, { redirect: 'follow' }));
  if (poPodazaniu.redirected && poPodazaniu.url !== request.url) {
    return Response.redirect(poPodazaniu.url, 307);
  }
  return poPodazaniu;
}

/**
 * Czy odpowiedź wolno trzymać pod kluczem '/start'?
 *
 * Pod tym adresem serwer oddaje dwa różne formaty: dokument (`text/html`)
 * i payload RSC (`text/x-component`, nagłówek `RSC: 1`). Do cache może wejść
 * wyłącznie HTML — incydent na iPhone PWA: pod `/start` wylądował lot RSC,
 * a kolejna nawigacja z ikony wyrenderowała surowy `:HL[...]`.
 */
function czyHtml(response) {
  if (!response || !response.ok) return false;
  return (response.headers.get('content-type') || '').includes('text/html');
}

/**
 * Czy żądanie to nawigacja dokumentu (a nie zapytanie routera o payload RSC)?
 *
 * Router Nexta pobiera `/start` także jako `?_rsc=…` z nagłówkiem `RSC`
 * albo `Next-Router-Prefetch` (prefetch/`<Link>`). Takie żądanie nie może
 * wejść w cache-first shella startowego: jego odpowiedź to lot RSC, nie HTML.
 */
function czyDokumentStartu(request, url) {
  if (request.mode !== 'navigate') return false;
  if (url.searchParams.has('_rsc')) return false;
  if (request.headers.get('RSC')) return false;
  if (request.headers.get('Next-Router-Prefetch')) return false;
  return true;
}

/**
 * Odpowiedź dla nawigacji, która nie mogła dobić do serwera.
 *
 * Najpierw próbujemy statycznej `/offline` z cache (ma pełny wygląd aplikacji).
 * Gdy jej jeszcze nie ma — np. pierwsza instalacja przerwana przed
 * `cache.addAll` — oddajemy minimalny HTML, żeby użytkownik nigdy nie zobaczył
 * systemowego `chrome-error://chromewebdata/`.
 */
async function offlineFallback() {
  const cache = await caches.open(CACHE_NAME);
  const zapisana = await cache.match('/offline', { ignoreVary: true });
  if (zapisana) return zapisana;

  return new Response(
    `<!doctype html><html lang="pl"><head><meta charset="utf-8">` +
      `<meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<meta name="description" content="Twoja drużyna, Twoje zasady">` +
      `<title>Talent.</title>` +
      `<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;` +
      `background:#020617;color:#fff;font:16px/1.5 system-ui,sans-serif;padding:24px}` +
      `main{max-width:380px;text-align:center}a{display:block;margin-top:20px;padding:14px;` +
      `border-radius:12px;background:#22c55e;color:#052e16;font-weight:700;text-decoration:none}` +
      `p{color:rgba(255,255,255,.72)}</style></head><body><main>` +
      `<h1>Brak połączenia</h1><p>Ta strona potrzebuje internetu. Sprawdź zasięg i spróbuj ponownie.</p>` +
      `<a href="/start">Wróć do startu</a></main></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // TWARDY BYPASS tras autoryzacji i zaproszeń — na samym początku handlera.
  //
  // `/auth/callback?code=…` to powrót z Google OAuth z jednorazowym kodem
  // PKCE: każde dodatkowe żądanie (preload wyprzedzający nawigację, ponowienie
  // z cache) zużywa kod drugi raz i Supabase odpowiada `flow_state_not_found`.
  // `/auth/confirm` renderuje formularz zużywający jednorazowy token dopiero
  // po POST, a `/zaproszenia/<token>` zależy od ciasteczek i sesji. Gdy
  // przechodziły przez workera, Navigation Preload potrafił wyprzedzić
  // nawigację i drugi raz odpalić żądanie — w logach Supabase kończyło się to
  // parą `POST /verify` (`200`, potem `403 One-time token not found`).
  // `return` bez `respondWith` oznacza: przeglądarka obsługuje żądanie
  // dokładnie tak, jakby workera nie było (bez cache i bez preloadu).
  if (
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/zaproszenia/')
  ) {
    return;
  }

  // Ignorujemy wszystko co nie jest GET (m.in. `POST /auth/confirm/verify`
  // i POST-y Server Actions — worker nie może ich przechwycić ani zbuforować).
  if (request.method !== 'GET') return;

  // Tylko własne zasoby (Supabase, Google Fonts itd. zostawiamy przeglądarce)
  if (url.origin !== self.location.origin) return;

  // Wyjątek: statyczny shell startowy PWA. To dokument, ale w pełni statyczny
  // (bez danych użytkownika), więc może być cache-first — dzięki temu start
  // z ikony nie czeka na sieć ani na zimną funkcję serwera.
  //
  // v13: odpowiedź z cache idzie od razu, a świeża kopia dociąga się w tle.
  // Bez tego telefon po wdrożeniu serwowałby stary HTML `/start` wskazujący na
  // pliki JS, których na serwerze już nie ma (404 → splash nie rusza) — a
  // przekierowanie na Pulpit jest teraz inline skryptem w tym HTML-u.
  if (url.pathname === '/start') {
    // TYLKO nawigacja dokumentu. Ten sam adres obsługuje też payloady RSC
    // (prefetch routera: `?_rsc=…`, `RSC`, `Next-Router-Prefetch`), a klucz
    // cache jest bez query — zapis takiej odpowiedzi pod '/start' serwował
    // potem surowy lot RSC zamiast splashu. Żądania RSC oddajemy przeglądarce
    // bez `respondWith`, czyli idą prosto do sieci jak każda inna trasa.
    if (!czyDokumentStartu(request, url)) return;

    // Świeża kopia do odświeżenia cache w tle. Gdy przeglądarka wystartowała
    // Navigation Preload, dokument JUŻ leci do serwera — bierzemy tamtą
    // odpowiedź, żeby nie wysyłać drugiego, identycznego żądania.
    const zSieci = Promise.resolve(event.preloadResponse)
      .then((preload) => preload || fetch(request))
      .then((response) => {
        // Warunek `text/html`: poprzednio wystarczył status 200, więc odpowiedź
        // RSC (200 + `text/x-component`) też trafiała do cache.
        if (czyHtml(response)) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/start', responseClone));
        }
        return response;
      });

    event.respondWith(
      caches.match('/start', { ignoreVary: true }).then((cached) => {
        if (!cached) return zSieci.catch(() => offlineFallback());

        // Cache zatruty przez starą wersję workera (wpis RSC pod '/start'):
        // nie oddajemy go użytkownikowi, tylko kasujemy i bierzemy dokument
        // z sieci. Takie telefony nie muszą czekać na aktywację nowego SW.
        if (!czyHtml(cached)) {
          void caches.open(CACHE_NAME).then((cache) => cache.delete('/start'));
          return zSieci.catch(() => offlineFallback());
        }

        // Odświeżenie w tle nie może wywrócić odpowiedzi dla użytkownika
        // (np. brak sieci) — bierzemy to, co mamy w cache.
        void zSieci.catch(() => {});
        return cached;
      })
    );
    return;
  }

  // Nawigacje (HTML), payloady RSC (Accept: text/x-component) i /api/* — ZAWSZE z sieci,
  // żeby użytkownik nigdy nie zobaczył nieświeżych danych ani strony.
  //
  // Nawigacje przechodzimy tylko po to, żeby wykorzystać Navigation Preload:
  // dokument jest już w drodze, więc oddajemy go bez dodatkowego żądania.
  // Gdy preload nie dowiózł odpowiedzi, pobieramy dokument sami, z poprawną
  // obsługą 3xx (`pobierzDokument`) — inaczej `/dashboard` rodzica oddałby
  // pod swoim adresem treść `/rodzic`.
  if (request.mode === 'navigate') {
    const preload = event.preloadResponse;

    // Od v17 obsługujemy także przeglądarki bez Navigation Preload — inaczej
    // po utracie sieci nawigacja wracała do przeglądarki i kończyła się
    // systemowym `chrome-error://chromewebdata/` zamiast strony `/offline`.
    const zSieci = preload
      ? preload
          .then((response) => response || pobierzDokument(request))
          .catch(() => pobierzDokument(request))
      : pobierzDokument(request);

    event.respondWith(zSieci.catch(() => offlineFallback()));
    return;
  }
  if (request.headers.get('accept')?.includes('text/html')) return;
  if (url.pathname.startsWith('/api/')) return;
  if (!isStaticAsset(url)) return;

  // Cache first dla niezmiennych assetów (hash w nazwie) + fallback do sieci
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request).then((networkResponse) => {
        if (networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});

// ═══════════════════════════════════════════════════════════════
// Powiadomienia push (poziom 3)
//
// Payload wysyła `lib/push.ts`: { title, body, url, tag, icon, badge }.
// Ten sam `tag` zastępuje poprzednie powiadomienie (np. „nieobecność do
// decyzji” nie mnoży się przy każdym zgłoszeniu).
// ═══════════════════════════════════════════════════════════════

self.addEventListener('push', (event) => {
  const domyslne = {
    title: 'Talent',
    body: 'Masz nowe powiadomienie.',
    url: '/',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag: undefined,
  };

  let dane = domyslne;
  if (event.data) {
    try {
      dane = { ...domyslne, ...event.data.json() };
    } catch {
      dane = { ...domyslne, body: event.data.text() };
    }
  }

  event.waitUntil(
    self.registration.showNotification(dane.title, {
      body: dane.body,
      icon: dane.icon || '/icons/icon-192.png',
      badge: dane.badge || '/icons/badge-72.png',
      tag: dane.tag,
      data: { url: dane.url || '/' },
    })
  );
});

// Klik w powiadomienie: jeśli aplikacja jest już otwarta, tylko ją
// aktywujemy i przenosimy na właściwą zakładkę. Inaczej otwieramy okno.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const sciezka = (event.notification.data && event.notification.data.url) || '/';
  const cel = new URL(sciezka, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const klienci = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const klient of klienci) {
        if (klient.url.startsWith(self.location.origin)) {
          await klient.focus();
          if ('navigate' in klient) {
            try {
              await klient.navigate(cel);
            } catch {
              // Nawigacja bywa zablokowana, gdy stronę kontroluje inny worker —
              // wtedy wystarczy samo przywrócenie karty.
            }
          }
          return;
        }
      }
      await self.clients.openWindow(cel);
    })()
  );
});

// ═══════════════════════════════════════════════════════════════
// Odświeżenie subskrypcji (pushsubscriptionchange)
//
// Przeglądarka potrafi unieważnić subskrypcję sama — po wyczyszczeniu danych
// witryny albo gdy usługa push (FCM/Mozilla) rotonuje endpoint. Dotąd taki
// telefon po cichu wypadał z obiegu: `lib/push.ts` dostawał 404/410, kasował
// wiersz i kadra przestawała dostawać alerty, dopóki ktoś nie wszedł
// w Ustawienia i nie włączył pusha od nowa.
//
// Ten handler zapisuje nową subskrypcję bez udziału użytkownika. Klucz VAPID
// bierzemy ze starej subskrypcji (przeglądarki go oddają), a gdy go brak —
// z `/api/push/klucz`. Zapis idzie po HTTP do `/api/push/subskrypcja`, bo
// service worker nie może wywołać Server Action.
// ═══════════════════════════════════════════════════════════════

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = self.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function kluczVapid(staraSubskrypcja) {
  const zeStarej =
    staraSubskrypcja &&
    staraSubskrypcja.options &&
    staraSubskrypcja.options.applicationServerKey;
  if (zeStarej) return zeStarej;

  const odpowiedz = await fetch('/api/push/klucz', { cache: 'no-store' });
  if (!odpowiedz.ok) return null;
  const dane = await odpowiedz.json();
  return dane && dane.publicKey ? urlBase64ToUint8Array(dane.publicKey) : null;
}

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const klucz = await kluczVapid(event.oldSubscription);
        if (!klucz) return;

        const subskrypcja = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: klucz,
        });

        await fetch('/api/push/subskrypcja', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subskrypcja: subskrypcja.toJSON(),
            userAgent: self.navigator.userAgent,
          }),
        });
      } catch {
        // Brak sesji (401), brak sieci albo wyłączone powiadomienia —
        // nie ma czego ratować w tle. Użytkownik włączy push w Ustawieniach,
        // a stary, martwy wiersz i tak zniknie przy najbliższej wysyłce.
      }
    })()
  );
});
