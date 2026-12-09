const CACHE_NAME = 'talent-static-v13';
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  // UWAGA: nie pre-cache'ujemy /talent-bg.webp — ten obraz jest używany tylko
  // w @media (min-width: 768px), więc na telefonie nie jest nigdy wyświetlany.
  // Przeglądarka pobierze go sama (i tak trafi do cache) dopiero na desktopie.
  //
  // Statyczny shell startowy PWA. `start_url` w manifeście wskazuje teraz
  // bezpośrednio `/dashboard` (splash to dodatkowy dokument: na LTE ~150–250 ms
  // straty), ale ikony zainstalowane wcześniej mają zapisany stary adres
  // startowy i otwierają właśnie `/start` — dlatego zostaje w cache.
  // Wordmark nie potrzebuje osobnych plików: `WordmarkTalent` rysuje napis
  // jako SVG w HTML, więc cache'owany `/start` ma go w środku. v12: napis
  // dostał pogrubione krzywe (Inter 900), więc stary HTML z cache musiał
  // zostać unieważniony — inaczej telefon pokazywałby lekką odmianę logo.
  '/start'
];

// Cache'ujemy WYŁĄCZNIE niezmienne pliki statyczne:
// - /_next/static/* ma hash w nazwie, więc może być cache-first na zawsze,
// - obrazki/fonty/ikony zmieniają się rzadko.
// Świadomie NIE dotykamy: nawigacji (HTML), payloadów RSC (Accept: text/x-component),
// /api/* ani żądań do Supabase — inaczej użytkownik zobaczyłby nieświeże dane.
const STATIC_PATH_PREFIXES = ['/_next/static/', '/icons/'];
const STATIC_EXTENSIONS = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|mjs)$/i;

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

// Aktywacja: czyszczenie starych wersji
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map(key => { if (key !== CACHE_NAME) return caches.delete(key); })
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignorujemy wszystko co nie jest GET
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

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
    event.respondWith(
      caches.match('/start', { ignoreVary: true }).then((cached) => {
        const zSieci = fetch(request).then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/start', responseClone));
          }
          return response;
        });

        if (!cached) return zSieci;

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
  if (request.mode === 'navigate') return;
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
