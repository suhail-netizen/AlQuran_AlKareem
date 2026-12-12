// ------------------------------------------------------------------
// Service worker for the start screen (welcome, language, apps menu), so it opens offline.
// Files are served from the cache and refreshed in the background: an update shows on the next load.
// It never handles anything under quran/ (or another app's folder): each app has its own worker.
// Bump VERSION when you change which files make up the start screen.
// ------------------------------------------------------------------

const VERSION = 'v3';
const CACHE = `launcher-${VERSION}`;
const FILES = [
  './', './index.html', './launcher.css', './launcher.js', './manifest.webmanifest',
  './quran/icons/icon-192.png', './quran/icons/favicon.png', './quran/fonts/KFGQPC-Hafs-V30.ttf',
];
// Folders that belong to apps with their own service worker.
const APP_FOLDERS = ['quran/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((u) => new Request(u, { cache: 'reload' }))))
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
    event.respondWith(staleWhileRevalidate(event, new Request(new URL('./index.html', self.registration.scope))));
    return;
  }
  event.respondWith(staleWhileRevalidate(event, req));
});

async function staleWhileRevalidate(event, req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const refresh = fetch(req)
    .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
    .catch(() => null);
  event.waitUntil(refresh);
  if (hit) return hit;
  return (await refresh) || new Response('غير متوفر دون اتصال · Not available offline', {
    status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
