// ------------------------------------------------------------------
// Service worker: lets the reader open and work offline.
//  - App shell (HTML/CSS/JS/data/font/icons + Swiper in vendor/): stored at install, then served
//    from the cache and refreshed in the background, so an update shows on the next launch.
//    Bump SHELL_VERSION when you change which files make up the shell.
//  - tafsir/*.json: never stored here; app.js saves the ones the user chooses to download.
//  - tafsir/<id>/NNN.json (one Mushaf page of a work): app.js stores each page it reads in
//    "quran-tafsir-pages"; here they are served from that cache first, so read pages work offline.
//  - Pages/NNN.html: stored the first time each is read (or all at once by the app's
//    "download for offline" button) and served from the cache from then on. app.js clears this
//    cache when build_app_data.py reports a new pages version.
// ------------------------------------------------------------------

const SHELL_VERSION = 'v44';
const SHELL_CACHE = `quran-shell-${SHELL_VERSION}`;
const PAGES_CACHE = 'quran-pages-v2';   // must match app.js and ../launcher.js

const SHELL_FILES = [
  './', './index.html', './style.css', './app.js', './manifest.webmanifest',
  './search.js', './recite.js', './data/app_index.js', './data/quran_text.js', './data/search_data.js', './tafsir/catalog.json',
  './fonts/KFGQPC-Hafs-V30.ttf',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.png', './icons/apple-touch-icon.png',
  './vendor/swiper-bundle.min.css', './vendor/swiper-bundle.min.js',
  // Shared light/dark colours from the start screen (site root)
  '../theme.css', '../theme.js', '../nav.js', '../lock.js',
  // Prayer-time alert (banner, Takbir and Athan) from the start screen's prayer app
  '../prayer/athan-alert.js', '../prayer/vendor/adhan.umd.min.js', '../prayer/prayer-core.js', '../prayer/sounds/athan.mp3', '../prayer/sounds/takbir.mp3',
  // Brand title fonts that theme.css loads
  '../fonts/amiri-arabic-400-normal.woff2', '../fonts/amiri-arabic-700-normal.woff2', '../fonts/amiri-latin-400-normal.woff2', '../fonts/amiri-latin-700-normal.woff2', '../fonts/cormorant-garamond-latin-500-normal.woff2', '../fonts/cormorant-garamond-latin-600-normal.woff2', '../fonts/cormorant-garamond-latin-ext-500-normal.woff2', '../fonts/cormorant-garamond-latin-ext-600-normal.woff2',
];
const SHARED = ['../theme.css', '../theme.js', '../nav.js', '../lock.js', '../prayer/athan-alert.js', '../prayer/vendor/adhan.umd.min.js', '../prayer/prayer-core.js', '../prayer/sounds/athan.mp3', '../prayer/sounds/takbir.mp3', '../fonts/amiri-arabic-400-normal.woff2', '../fonts/amiri-arabic-700-normal.woff2', '../fonts/amiri-latin-400-normal.woff2', '../fonts/amiri-latin-700-normal.woff2', '../fonts/cormorant-garamond-latin-500-normal.woff2', '../fonts/cormorant-garamond-latin-600-normal.woff2', '../fonts/cormorant-garamond-latin-ext-500-normal.woff2', '../fonts/cormorant-garamond-latin-ext-600-normal.woff2'].map((u) => new URL(u, self.registration.scope).href);

// Cloudflare answers "x.html" and "folder/index.html" with a redirect to "x" and "folder/". The browser
// follows it, but refuses to show a followed-redirect answer for a page launch, so every answer is
// copied without its redirect mark before it is stored or served.
const clean = (res) => (res && res.redirected
  ? res.blob().then((body) => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }))
  : Promise.resolve(res));
const fetchClean = (req) => fetch(req).then(clean);
const storeAll = (cache, urls) => Promise.all(urls.map((u) => {
  const req = new Request(u, { cache: 'reload' });
  return fetchClean(req).then((res) => {
    if (!res.ok) throw new TypeError(`${req.url}: ${res.status}`);
    return cache.put(req, res);
  });
}));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => storeAll(cache, SHELL_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => (k.startsWith('quran-shell-') && k !== SHELL_CACHE) || k === 'quran-pages')
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isPage = (url) => /\/Pages\/\d{3}\.html$/.test(url.pathname);
// Tafsir files are stored only when the user downloads one (app.js keeps them in "quran-tafsir").
const isTafsir = (url) => /\/tafsir\/[\w-]+\.json$/.test(url.pathname) && !url.pathname.endsWith('/catalog.json');
const isTafsirPage = (url) => /\/tafsir\/[\w-]+\/\d{3}\.json$/.test(url.pathname);
const TAFSIR_PAGES_CACHE = 'quran-tafsir-pages';   // must match app.js

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (isPage(url)) {
    event.respondWith(cacheFirst(req, PAGES_CACHE));
    return;
  }
  if (isTafsirPage(url)) {
    event.respondWith(caches.match(req, { cacheName: TAFSIR_PAGES_CACHE }).then((hit) => hit || fetch(req)));
    return;
  }
  if (isTafsir(url)) {
    event.respondWith(caches.match(req, { cacheName: 'quran-tafsir' }).then((hit) => hit || fetch(req)));
    return;
  }
  if (req.mode === 'navigate') {
    // Any navigation inside the app gets index.html (the page number lives in the #hash).
    event.respondWith(staleWhileRevalidate(event, new Request(new URL('./index.html', self.registration.scope))));
    return;
  }
  if (SHARED.includes(url.origin + url.pathname)
      || (url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname))) {
    event.respondWith(staleWhileRevalidate(event, req));
  }
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetchClean(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const refresh = fetchClean(req)
    .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
    .catch(() => null);
  event.waitUntil(refresh);
  if (hit) return hit;
  return (await refresh) || new Response('غير متوفر دون اتصال', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
