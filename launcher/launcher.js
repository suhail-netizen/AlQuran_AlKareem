// ------------------------------------------------------------------
// Start screen for the kiosk tablets: welcome -> language -> apps menu.
//
// To add an app, add an entry to APPS. `url` is relative to this page; apps on the same site share
// the chosen language through localStorage ('app.lang': 'ar' or 'en').
//
// Settings, read once from the Start URL and remembered on the tablet:
//   ?kiosk=1      kiosk mode (Fully Kiosk): hides links that leave the app, saves the whole Mushaf
//                 for offline reading, and returns to this welcome screen when the tablet sits idle.
//   ?kiosk=0      back to the normal website behaviour.
//   ?idle=10      minutes without a touch before returning to the welcome screen (kiosk mode;
//                 default 10, 0 turns it off).
// ------------------------------------------------------------------

const APPS = [
  {
    id: 'quran',
    url: 'quran/',
    icon: 'quran/icons/icon-192.png',
    name: { ar: 'القرآن الكريم', en: 'Al-Quran Al-Kareem' },
    desc: {
      ar: 'مصحف المدينة النبوية مع التلوين الموضوعي وفهرس السور والأجزاء',
      en: 'The Madinah Mushaf with thematic colours and a surah and juz index',
    },
    // How many Mushaf pages are saved on this tablet (shown under the tile).
    offline: { cache: 'quran-pages-v2', total: 604 },
  },
];

const T = {
  ar: {
    home: 'الرئيسية', language: 'اللغة', menuTitle: 'التطبيقات',
    offlineReady: 'محفوظ للقراءة دون اتصال', offlinePart: (n, t) => `محفوظ ${ar(n)} من ${ar(t)} صفحة دون اتصال`,
  },
  en: {
    home: 'Home', language: 'Language', menuTitle: 'Apps',
    offlineReady: 'Saved for offline reading', offlinePart: (n, t) => `${n} of ${t} pages saved for offline reading`,
  },
};

const $ = (id) => document.getElementById(id);
const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const store = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};

// ---- Settings from the Start URL ----
const params = new URLSearchParams(location.search);
if (params.has('kiosk')) store.set('app.kiosk', params.get('kiosk') === '1' ? '1' : '0');
if (params.has('idle')) store.set('app.idleMin', String(Math.max(0, parseInt(params.get('idle'), 10) || 0)));
const KIOSK = store.get('app.kiosk') === '1';
const IDLE_MIN = KIOSK ? parseInt(store.get('app.idleMin', '10'), 10) : 0;
store.set('app.launcher', '1');      // tells the apps to show a Home button that comes back here

let lang = store.get('app.lang', 'ar') === 'en' ? 'en' : 'ar';

// ---- Screens ----
let current = 'welcome';
function show(name) {
  current = name;
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name === 'lang') {
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('last', b.dataset.lang === lang));
  }
  if (name === 'menu') refreshOffline();
  resetIdle();
}

function setLang(l) {
  lang = l;
  store.set('app.lang', l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = l === 'ar' ? 'التطبيقات' : 'Apps';
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[l][el.dataset.t]; });
  renderApps();
}

function renderApps() {
  const grid = $('app-grid');
  grid.replaceChildren();
  for (const app of APPS) {
    const a = document.createElement('a');
    a.className = 'app-tile';
    a.href = app.url;
    a.dataset.app = app.id;
    a.innerHTML = `<img alt="" src="${app.icon}">
      <div><div class="app-name"></div><div class="app-desc"></div><div class="app-status"></div></div>`;
    a.querySelector('.app-name').textContent = app.name[lang];
    a.querySelector('.app-desc').textContent = app.desc[lang];
    a.addEventListener('click', () => a.classList.add('opening'));
    grid.appendChild(a);
  }
  refreshOffline();
}

async function refreshOffline() {
  if (!window.caches) return;
  for (const app of APPS) {
    if (!app.offline) continue;
    const el = document.querySelector(`.app-tile[data-app="${app.id}"] .app-status`);
    if (!el) continue;
    try {
      if (!(await caches.has(app.offline.cache))) { el.textContent = ''; continue; }
      const n = (await (await caches.open(app.offline.cache)).keys()).length;
      el.textContent = n >= app.offline.total ? `✓ ${T[lang].offlineReady}` : n ? T[lang].offlinePart(n, app.offline.total) : '';
    } catch (e) { el.textContent = ''; }
  }
}

// ---- Clock and dates on the welcome screen ----
function tick() {
  const now = new Date();
  const fmt = (loc, opts) => { try { return new Intl.DateTimeFormat(loc, opts).format(now); } catch (e) { return ''; } };
  $('clock-time').textContent = fmt('ar-SA', { hour: 'numeric', minute: '2-digit' });
  $('clock-hijri').textContent = fmt('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('clock-greg').textContent = fmt('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ---- Idle: back to the welcome screen (kiosk mode) ----
let idleTimer = null;
function resetIdle() {
  clearTimeout(idleTimer);
  if (current === 'welcome') {
    // Sitting on the welcome screen: reload about once an hour so site updates reach the tablet.
    if (KIOSK) idleTimer = setTimeout(() => { if (navigator.onLine) location.replace('./'); else resetIdle(); }, 60 * 60000);
    return;
  }
  if (IDLE_MIN > 0) idleTimer = setTimeout(() => show('welcome'), IDLE_MIN * 60000);
}
['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, resetIdle, { passive: true }));

// ---- Offline: this page, and the Quran reader's files before it is first opened ----
function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
  navigator.serviceWorker.register('quran/sw.js', { scope: 'quran/' }).catch(() => {});
}

// ---- Start ----
$('screen-welcome').addEventListener('click', () => show('lang'));
document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.lang); show('menu'); }));
$('menu-home').addEventListener('click', () => show('welcome'));
$('menu-lang').addEventListener('click', () => show('lang'));
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pageshow', (e) => {
  // Coming back with the browser's back/forward cache: drop the "opening" look on the tile.
  if (e.persisted) document.querySelectorAll('.app-tile.opening').forEach((t) => t.classList.remove('opening'));
});

setLang(lang);
tick();
setInterval(tick, 15000);
setupOffline();
// The apps' Home button opens "./#menu": skip straight to the menu.
show(location.hash === '#menu' ? 'menu' : 'welcome');
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
