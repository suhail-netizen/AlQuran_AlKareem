// ------------------------------------------------------------------
// Service worker for the start screen (welcome, language, apps menu), so it opens offline.
// Files are served from the cache and refreshed in the background: an update shows on the next load.
// It never handles anything under quran/ (or another app's folder): each app has its own worker.
// Bump VERSION when you change which files make up the start screen.
// ------------------------------------------------------------------

const VERSION = 'v108';
const CACHE = `launcher-${VERSION}`;
const FILES = [
  './', './index.html', './launcher.css', './launcher.js', './manifest.webmanifest', './theme.css', './theme.js', './nav.js', './lock.js',
  './brand/logo-gold.svg', './brand/logo-tasama-cream.svg', './brand/logo-tasama.svg', './brand/logo-tasama-watermark.svg', './brand/logo-tasama-watermark-cream.svg', './brand/logo-tasama-watermark-darkpage.svg', './brand/icons/favicon.png', './brand/icons/apple-touch-icon.png', './brand/icons/icon-192.png', './brand/band.svg', './brand/bismillah.svg', './brand/star-tile.svg',
  './brand/badges/quran-light.svg', './brand/badges/quran-dark.svg', './brand/badges/hadith-light.svg', './brand/badges/hadith-dark.svg', './brand/badges/notes-light.svg', './brand/badges/notes-dark.svg', './brand/badges/prayer-light.svg', './brand/badges/prayer-dark.svg', './brand/badges/calendar-light.svg', './brand/badges/calendar-dark.svg', './brand/badges/radio-light.svg', './brand/badges/radio-dark.svg', './brand/badges/weather-light.svg', './brand/badges/weather-dark.svg',
  './fonts/amiri-arabic-400-normal.woff2', './fonts/amiri-arabic-700-normal.woff2', './fonts/amiri-latin-400-normal.woff2', './fonts/amiri-latin-700-normal.woff2', './fonts/cormorant-garamond-latin-500-normal.woff2', './fonts/cormorant-garamond-latin-600-normal.woff2', './fonts/cormorant-garamond-latin-ext-500-normal.woff2', './fonts/cormorant-garamond-latin-ext-600-normal.woff2',
  './quran/icons/icon-192.png', './quran/icons/favicon.png', './quran/fonts/KFGQPC-Hafs-V30.ttf',
  './prayer/', './prayer/index.html', './prayer/prayer.css', './prayer/prayer.js', './prayer/prayer-core.js',
  './prayer/icon.svg', './prayer/vendor/adhan.umd.min.js', './prayer/cities.json',
  './prayer/qibla.js', './prayer/athan-alert.js', './prayer/sounds/athan.mp3', './prayer/sounds/takbir.mp3', './prayer/prayer-clock-ornaments.js', './prayer/prayer-clock.js', './prayer/prayer-clock.css', './clock/', './clock/index.html', './clock/clock.css', './clock/clock.js', './clock/saver.js',
  './weather/', './weather/index.html', './weather/weather.css', './weather/weather.js', './weather/weather-core.js', './weather/icon.svg',
  './calendar/', './calendar/index.html', './calendar/calendar.css', './calendar/calendar.js', './calendar/moon.js', './calendar/moon.webp', './calendar/icon.svg',
  './calendar/vendor/astronomy.browser.min.js',
  './radio/', './radio/index.html', './radio/radio.css', './radio/radio.js', './radio/radio-core.js', './radio/live.js', './radio/icon.svg', './radio/vendor/hls.light.min.js',
  './tv/', './tv/index.html', './tv/tv.css', './tv/tv.js', './tv/tv-core.js', './tv/tv-prayer.js', './tv/icon.svg',
  './hadith/', './hadith/index.html', './hadith/hadith.css', './hadith/hadith.js', './hadith/listen.js', './hadith/data/audio.json', './hadith/icon.svg', './hadith/data/nawawi.json', './hadith/data/umdah.json', './hadith/data/bulugh.json', './hadith/data/chapters-en.json',
  // موسوعة الأحاديث (HadeethEnc), about 18 MB, so the section works offline too
  './hadith/data/enc/core-ar.json', './hadith/data/enc/core-en.json', './hadith/data/enc/det-ar-00.json', './hadith/data/enc/det-ar-01.json', './hadith/data/enc/det-ar-02.json', './hadith/data/enc/det-ar-03.json', './hadith/data/enc/det-ar-04.json', './hadith/data/enc/det-ar-05.json', './hadith/data/enc/det-ar-06.json', './hadith/data/enc/det-ar-07.json', './hadith/data/enc/det-ar-08.json', './hadith/data/enc/det-ar-09.json', './hadith/data/enc/det-ar-10.json', './hadith/data/enc/det-ar-11.json', './hadith/data/enc/det-ar-12.json', './hadith/data/enc/det-ar-13.json', './hadith/data/enc/det-ar-14.json', './hadith/data/enc/det-ar-15.json', './hadith/data/enc/det-ar-16.json', './hadith/data/enc/det-ar-17.json', './hadith/data/enc/det-ar-18.json', './hadith/data/enc/det-ar-19.json', './hadith/data/enc/det-ar-20.json', './hadith/data/enc/det-ar-21.json', './hadith/data/enc/det-ar-22.json', './hadith/data/enc/det-ar-23.json', './hadith/data/enc/det-en-00.json', './hadith/data/enc/det-en-01.json', './hadith/data/enc/det-en-02.json', './hadith/data/enc/det-en-03.json', './hadith/data/enc/det-en-04.json', './hadith/data/enc/det-en-05.json', './hadith/data/enc/det-en-06.json', './hadith/data/enc/det-en-07.json', './hadith/data/enc/det-en-08.json', './hadith/data/enc/det-en-09.json', './hadith/data/enc/det-en-10.json', './hadith/data/enc/det-en-11.json', './hadith/data/enc/det-en-12.json', './hadith/data/enc/det-en-13.json', './hadith/data/enc/det-en-14.json', './hadith/data/enc/det-en-15.json', './hadith/data/enc/det-en-16.json', './hadith/data/enc/det-en-17.json', './hadith/data/enc/det-en-18.json', './hadith/data/enc/det-en-19.json', './hadith/data/enc/det-en-20.json', './hadith/data/enc/det-en-21.json', './hadith/data/enc/det-en-22.json', './hadith/data/enc/det-en-23.json', './hadith/data/enc/index.json',
  // Notebook, with the reader's Mushaf text, simple text (for searching ayat) and index, so it works offline
  './notes/', './notes/index.html', './notes/notes.css', './notes/notes.js', './notes/icon.svg',
  './quran/data/app_index.js', './quran/data/quran_text.js', './quran/data/search_data.js',
  // Help pages (the "?" button in every app) and their pictures, about 2.7 MB
  './help/help.js', './help/help.css',
  './help/img/account-1-ar.webp', './help/img/account-1-en.webp', './help/img/account-2-ar.webp', './help/img/account-2-en.webp', './help/img/account-3-ar.webp', './help/img/account-3-en.webp', './help/img/account-4-ar.webp', './help/img/account-4-en.webp', './help/img/calendar-1-ar.webp', './help/img/calendar-1-en.webp', './help/img/calendar-2-ar.webp', './help/img/calendar-2-en.webp', './help/img/calendar-3-ar.webp', './help/img/calendar-3-en.webp', './help/img/calendar-4-ar.webp', './help/img/calendar-4-en.webp', './help/img/hadith-1-ar.webp', './help/img/hadith-1-en.webp', './help/img/hadith-2-ar.webp', './help/img/hadith-2-en.webp', './help/img/hadith-3-ar.webp', './help/img/hadith-3-en.webp', './help/img/hadith-4-ar.webp', './help/img/hadith-4-en.webp', './help/img/live-1-ar.webp', './help/img/live-1-en.webp', './help/img/live-2-ar.webp', './help/img/live-2-en.webp', './help/img/live-3-ar.webp', './help/img/live-3-en.webp', './help/img/menu-1-ar.webp', './help/img/menu-1-en.webp', './help/img/menu-2-ar.webp', './help/img/menu-2-en.webp', './help/img/menu-3-ar.webp', './help/img/menu-3-en.webp', './help/img/menu-4-ar.webp', './help/img/menu-4-en.webp', './help/img/notes-1-ar.webp', './help/img/notes-1-en.webp', './help/img/notes-2-ar.webp', './help/img/notes-2-en.webp', './help/img/notes-3-ar.webp', './help/img/notes-3-en.webp', './help/img/notes-4-ar.webp', './help/img/notes-4-en.webp', './help/img/notes-5-ar.webp', './help/img/notes-5-en.webp', './help/img/prayer-1-ar.webp', './help/img/prayer-1-en.webp', './help/img/prayer-2-ar.webp', './help/img/prayer-2-en.webp', './help/img/prayer-3-ar.webp', './help/img/prayer-3-en.webp', './help/img/prayer-4-ar.webp', './help/img/prayer-4-en.webp', './help/img/prayer-5-ar.webp', './help/img/prayer-5-en.webp', './help/img/quran-1-ar.webp', './help/img/quran-1-en.webp', './help/img/quran-2-ar.webp', './help/img/quran-2-en.webp', './help/img/quran-3-ar.webp', './help/img/quran-3-en.webp', './help/img/quran-4-ar.webp', './help/img/quran-4-en.webp', './help/img/quran-5-ar.webp', './help/img/quran-5-en.webp', './help/img/quran-6-ar.webp', './help/img/quran-6-en.webp', './help/img/quran-7-ar.webp', './help/img/quran-7-en.webp', './help/img/weather-1-ar.webp', './help/img/weather-1-en.webp', './help/img/weather-2-ar.webp', './help/img/weather-2-en.webp', './help/img/weather-3-ar.webp', './help/img/weather-3-en.webp',
  './credits/', './credits/index.html', './credits/credits.css', './credits/credits.js', './quran/tafsir/catalog.json',
];
// Folders this worker leaves to the network: apps with their own service worker (quran/), and the
// review link (review/, which forwards to quran/?review=1; without this it would get the start screen).
const APP_FOLDERS = ['quran/', 'review/'];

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
    caches.open(CACHE)
      .then((cache) => storeAll(cache, FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith('launcher-') && k !== CACHE)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const scopePath = new URL(self.registration.scope).pathname;
const inAppFolder = (url) => APP_FOLDERS.some((f) => url.pathname.startsWith(scopePath + f));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const shared = FILES.some((f) => new URL(f, self.registration.scope).href === url.href);
  if (inAppFolder(url) && !shared) return;          // the app's own worker (or the network) handles it
  if (req.mode === 'navigate') {
    // A page of the start screen (./, prayer/, clock/, weather/, calendar/, radio/, tv/, hadith/, notes/ or credits/): serve that page; anything else gets the start screen.
    const page = url.pathname.endsWith('/') ? new URL('index.html', url) : url;
    const known = FILES.some((f) => new URL(f, self.registration.scope).href === page.href);
    event.respondWith(staleWhileRevalidate(event, new Request(known ? page : new URL('./index.html', self.registration.scope))));
    return;
  }
  event.respondWith(staleWhileRevalidate(event, req));
});

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const refresh = fetchClean(req)
    .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
    .catch(() => null);
  event.waitUntil(refresh);
  if (hit) return hit;
  return (await refresh) || new Response('غير متوفر دون اتصال · Not available offline', {
    status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
