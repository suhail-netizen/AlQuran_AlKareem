// ------------------------------------------------------------------
// Start screen for the kiosk tablets: welcome -> language -> name and email -> apps menu.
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
//   ?device=Tablet-01  a name for this tablet, sent with each sign-up (otherwise a random id).
// ------------------------------------------------------------------

// Name and email sign-ups (for competitions and future content). Paste the web app URL of the
// Google Apps Script in tools/signup-sheet.gs here; until then sign-ups wait on each tablet.
// Set ask: false to skip the screen altogether.
const SIGNUP = {
  ask: true,
  endpoint: '',
};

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
    emailTitle: 'سجّل اسمك وبريدك الإلكتروني',
    emailWhy: 'لنرسل لك المسابقات والمحتوى الجديد. يمكنك التخطي والمتابعة دون تسجيل.',
    nameLabel: 'الاسم', emailLabel: 'البريد الإلكتروني',
    consent: 'أوافق على حفظ اسمي وبريدي الإلكتروني لإرسال المسابقات والمحتوى الجديد لي، ويمكنني طلب حذفها في أي وقت.',
    continue: 'متابعة', skip: 'تخطٍّ',
    errName: 'اكتب اسمك.', errEmail: 'اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com', errConsent: 'يلزم وضع علامة الموافقة للتسجيل، أو اضغط «تخطٍّ».',
    hello: (n) => `مرحبًا ${n}`,
  },
  en: {
    home: 'Home', language: 'Language', menuTitle: 'Apps',
    offlineReady: 'Saved for offline reading', offlinePart: (n, t) => `${n} of ${t} pages saved for offline reading`,
    emailTitle: 'Enter your name and email',
    emailWhy: 'So we can send you competitions and new content. You can skip this and continue without signing up.',
    nameLabel: 'Name', emailLabel: 'Email',
    consent: 'I agree that my name and email are saved to send me competitions and new content, and I can ask for them to be deleted at any time.',
    continue: 'Continue', skip: 'Skip',
    errName: 'Please enter your name.', errEmail: 'Please enter a valid email, like name@example.com', errConsent: 'Please tick the box to sign up, or tap «Skip».',
    hello: (n) => `Welcome, ${n}`,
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
if (params.get('device')) store.set('app.device', params.get('device').slice(0, 40));
if (!store.get('app.device')) store.set('app.device', `T-${Math.random().toString(36).slice(2, 8)}`);

let lang = store.get('app.lang', 'ar') === 'en' ? 'en' : 'ar';

// ---- Screens ----
let current = 'welcome';
function show(name) {
  current = name;
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name === 'lang') {
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('last', b.dataset.lang === lang));
  }
  if (name === 'menu') { refreshOffline(); showUser(); }
  if (name === 'welcome') endSession();
  if (name === 'email') startEmail();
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

// ---- Name and email ----
// The person using the tablet now: { name, email } once they sign up, 'skipped', or null. Kept in
// localStorage key app.user so apps can use it too; cleared when the welcome screen shows again.
let session = null;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function afterLanguage() { show(SIGNUP.ask && !session ? 'email' : 'menu'); }

function startEmail() {
  $('email-form').reset();
  $('email-error').textContent = '';
  document.querySelectorAll('#email-form input').forEach((i) => i.removeAttribute('aria-invalid'));
}

function endSession() {
  session = null;
  try { localStorage.removeItem('app.user'); } catch (e) { /* ignore */ }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

function showUser() {
  $('menu-user').textContent = session && session.name ? T[lang].hello(session.name) : '';
}

function submitEmail(e) {
  e.preventDefault();
  const name = $('name-input').value.trim().replace(/\s+/g, ' ');
  const email = $('email-input').value.trim().toLowerCase();
  const fail = (input, key) => {
    document.querySelectorAll('#email-form input').forEach((i) => i.removeAttribute('aria-invalid'));
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
    $('email-error').textContent = T[lang][key];
  };
  if (!name) return fail($('name-input'), 'errName');
  if (!EMAIL_RE.test(email)) return fail($('email-input'), 'errEmail');
  if (!$('consent-input').checked) return fail(null, 'errConsent');
  session = { name, email };
  store.set('app.user', JSON.stringify(session));
  queueSignup({ name, email, lang, consent: true, time: new Date().toISOString(), device: store.get('app.device') });
  document.activeElement.blur();
  show('menu');
}

// Sign-ups wait in localStorage (app.outbox) until they reach the Google Sheet, so none are lost offline.
function readOutbox() { try { return JSON.parse(store.get('app.outbox', '[]')) || []; } catch (e) { return []; } }
function queueSignup(entry) {
  const box = readOutbox();
  box.push(entry);
  store.set('app.outbox', JSON.stringify(box.slice(-2000)));
  flushOutbox();
}
let flushing = false;
async function flushOutbox() {
  if (flushing || !SIGNUP.endpoint || !navigator.onLine) return;
  flushing = true;
  try {
    let box = readOutbox();
    while (box.length) {
      // text/plain + no-cors: a "simple" request that Apps Script accepts without a CORS preflight.
      await fetch(SIGNUP.endpoint, {
        method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(box[0]),
      });
      box = readOutbox().slice(1);
      store.set('app.outbox', JSON.stringify(box));
    }
  } catch (e) { /* offline or blocked: try again later */ }
  flushing = false;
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
document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.lang); afterLanguage(); }));
$('email-form').addEventListener('submit', submitEmail);
$('email-skip').addEventListener('click', () => { session = 'skipped'; store.set('app.user', '"skipped"'); show('menu'); });
window.addEventListener('online', flushOutbox);
setInterval(flushOutbox, 10 * 60000);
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
flushOutbox();
// Coming back from an app keeps the person who signed in (until the welcome screen shows again).
try { const u = JSON.parse(store.get('app.user', 'null')); if (u === 'skipped' || (u && u.email)) session = u; } catch (e) { /* ignore */ }
// The apps' Home button opens "./#menu": skip straight to the menu.
show(location.hash === '#menu' ? 'menu' : 'welcome');
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
