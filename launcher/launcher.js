// ------------------------------------------------------------------
// Start screen for the kiosk tablets: welcome -> language -> name and email -> apps menu.
//
// To add an app, add an entry to APPS. `url` is relative to this page; apps on the same site share
// the chosen language through localStorage ('app.lang': 'ar' or 'en'). Its menu button is the badge
// brand/badges/<id>-light.svg (light mode) and <id>-dark.svg (dark mode), in the app's family colour: add an icon for it in
// tools/make_badges.py and run that script. `icon` is the plain app icon, used where there is no badge.
//
// Settings, read once from the Start URL and remembered on the tablet:
//   ?kiosk=1      kiosk mode (Fully Kiosk): hides links that leave the app, saves the whole Mushaf
//                 for offline reading, and shows the lock screen when the tablet sits idle or wakes (lock.js).
//   ?kiosk=0      back to the normal website behaviour.
//   ?idle=10      minutes without a touch in an app before the lock screen (kiosk mode; default 10,
//                 0 turns it off).
//   ?clockidle=3  the same on the start screen and the apps menu (default 3, 0 turns it off). The lock screen
//                 also comes on when the tablet wakes; ?clockwake=0 turns that off.
//   ?device=Tablet-01  a name for this tablet, sent with each sign-up (otherwise a random id).
//   ?city=riyadh&method=UmmAlQura&asr=shafi&hijri=islamic-umalqura&hijriAdjust=0
//                 prayer times and Hijri calendar for this tablet (see prayer/prayer-core.js).
// ------------------------------------------------------------------

// Name and email sign-ups (for competitions and future content). Paste the web app URL of the
// Google Apps Script in tools/signup-sheet.gs here; until then sign-ups wait on each tablet.
// Set ask: false to skip the screen altogether.
const SIGNUP = {
  ask: true,
  endpoint: '',
  // Each tablet also sends a status row (model, screen, battery, Mushaf saved...) at most this
  // often, to the "Tablets" tab of the same sheet. 0 turns it off.
  statusEveryMinutes: 60,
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
  {
    // Hadith collections in sections (An-Nawawi's Forty, Umdat al-Ahkam, Bulugh al-Maram, HadeethEnc's Hadith Encyclopedia), one card per hadith. Data: hadith/data/*.json.
    id: 'hadith',
    url: 'hadith/',
    icon: 'hadith/icon.svg',
    name: { ar: 'الحديث الشريف', en: 'Al-Hadith As-Shareef' },
    desc: {
      ar: 'الأربعون النووية وعمدة الأحكام وبلوغ المرام، كل حديث في بطاقة، مع البحث',
      en: "An-Nawawi's Forty, Umdat al-Ahkam and Bulugh al-Maram, one card per hadith, with search",
    },
  },
  {
    // The user's own notes (rich text, ayat by @2:255, hadith, tafsir), kept on this tablet: localStorage 'notes.n.<id>'.
    id: 'notes',
    url: 'notes/',
    icon: 'notes/icon.svg',
    name: { ar: 'الدفتر', en: 'Notebook' },
    desc: {
      ar: 'دوّن ملاحظاتك وأدرج الآيات والأحاديث والتفسير بضغطة',
      en: 'Write notes and insert ayat, hadith and tafsir in one step',
    },
    // Shows how many notes are saved under the tile.
    status: () => notesStatus(),
  },
  {
    id: 'prayer',
    url: 'prayer/',
    icon: 'prayer/icon.svg',
    name: { ar: 'مواقيت الصلاة', en: 'Prayer times' },
    desc: {
      ar: 'مواقيت اليوم والشهر مع التقويم الهجري (أم القرى أو غيره)',
      en: 'Daily and monthly prayer times with the Hijri calendar (Umm al-Qura or others)',
    },
    // Shows the next prayer under the tile.
    status: () => nextPrayerText(),
    // Small Settings button on the tile: city, method, Asr and Hijri calendar.
    settings: 'prayer/#settings',
  },
  {
    id: 'calendar',
    url: 'calendar/',
    icon: 'calendar/icon.svg',
    name: { ar: 'التقويم', en: 'Calendar' },
    desc: {
      ar: 'التاريخ الهجري والميلادي جنبًا إلى جنب، وأطوار القمر، وتحويل التاريخ',
      en: 'Hijri and Gregorian dates side by side, moon phases and a date converter',
    },
    // Shows today's Hijri date under the tile.
    status: () => (window.Prayer ? Prayer.hijriNow(new Date(), lang, { day: 'numeric', month: 'long', year: 'numeric' }) : ''),
  },
  {
    // One screen with two tabs: Video (TV channels, tv/tv-core.js) and Audio (radio stations,
    // radio/radio-core.js). The old tv/ address forwards to radio/#video.
    id: 'radio',
    url: 'radio/',
    icon: 'radio/icon.svg',
    name: { ar: 'البث المباشر', en: 'Live' },
    desc: {
      ar: 'مرئي ومسموع: قناتا القرآن الكريم والسنة النبوية، وإذاعات القرآن الكريم (يحتاج إلى الإنترنت)',
      en: 'Watch Holy Quran TV and Sunnah TV, or listen to Quran radio (needs the internet)',
    },
    // Shows the last channel or station under the tile (from the tab last open).
    status: () => liveStatus(),
  },
  {
    id: 'weather',
    url: 'weather/',
    icon: 'weather/icon.svg',
    name: { ar: 'الطقس', en: 'Weather' },
    desc: {
      ar: 'الطقس الآن والساعات القادمة والأيام السبعة لمدينة مواقيت الصلاة',
      en: 'Weather now, the next hours and 7 days for the prayer times city',
    },
    // Shows the temperature and sky under the tile (last saved forecast).
    status: () => (window.Weather ? Weather.short(lang) : ''),
  },
];

const T = {
  ar: {
    home: 'الرئيسية', language: 'اللغة', settings: 'الإعدادات', account: 'حسابي', menuTitle: 'التطبيقات', appName: 'تسامى', aboutName: 'معنى الاسم',
    offlineReady: 'محفوظ للقراءة دون اتصال', offlinePart: (n, t) => `محفوظ ${ar(n)} من ${ar(t)} صفحة دون اتصال`,
    emailTitle: 'سجّل اسمك وبريدك الإلكتروني',
    emailWhy: 'لنرسل لك المسابقات والمحتوى الجديد. يمكنك التخطي والمتابعة دون تسجيل.',
    nameLabel: 'الاسم', emailLabel: 'البريد الإلكتروني',
    consent: 'أوافق على حفظ اسمي وبريدي الإلكتروني لإرسال المسابقات والمحتوى الجديد لي، ويمكنني طلب حذفها في أي وقت.',
    continue: 'متابعة', skip: 'تخطٍّ',
    errName: 'اكتب اسمك.', errEmail: 'اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com', errConsent: 'يلزم وضع علامة الموافقة للتسجيل، أو اضغط «تخطٍّ».',
    hello: (n) => `مرحبًا ${n}`,
    yourDetails: 'بياناتك', notSigned: 'لم تسجّل اسمك وبريدك بعد.', signUp: 'التسجيل', change: 'تعديل',
    prayerSettings: 'مواقيت الصلاة', prayerSettingsWhy: 'المدينة وطريقة الحساب ومذهب العصر والتقويم الهجري.', open: 'فتح',
    themeTitle: 'المظهر', themeWhy: 'ألوان التطبيقات: حسب إعداد الجهاز، أو فاتح دائمًا، أو داكن دائمًا.',
    themeAuto: 'حسب الجهاز', themeLight: 'فاتح', themeDark: 'داكن',
    deleteTitle: 'حذف بياناتي',
    deleteWhy: 'يحذف من هذا الجهاز اسمك وبريدك ولغتك وموضع قراءتك وإعداداتك وملاحظاتك في الدفتر، ويحذف تسجيلك من قائمتنا. يبقى المصحف المحفوظ على الجهاز.',
    deleteBtn: 'حذف بياناتي', deleteSure: 'هل أنت متأكد؟ لا يمكن التراجع عن الحذف.', deleteYes: 'نعم، احذف', cancel: 'إلغاء',
    copyright: '© 2026 وقف مُتسامي. جميع الحقوق محفوظة.',
    credits: 'المصادر والشكر',
    creditsWhy: 'مصادر نص القرآن والتفسير والبيانات والصور والخطوط في كل التطبيقات، وتراخيصها.',
  },
  en: {
    home: 'Home', language: 'Language', settings: 'Settings', account: 'My account', menuTitle: 'Apps', appName: 'Tasāmā', aboutName: 'About the name',
    offlineReady: 'Saved for offline reading', offlinePart: (n, t) => `${n} of ${t} pages saved for offline reading`,
    emailTitle: 'Enter your name and email',
    emailWhy: 'So we can send you competitions and new content. You can skip this and continue without signing up.',
    nameLabel: 'Name', emailLabel: 'Email',
    consent: 'I agree that my name and email are saved to send me competitions and new content, and I can ask for them to be deleted at any time.',
    continue: 'Continue', skip: 'Skip',
    errName: 'Please enter your name.', errEmail: 'Please enter a valid email, like name@example.com', errConsent: 'Please tick the box to sign up, or tap «Skip».',
    hello: (n) => `Welcome, ${n}`,
    yourDetails: 'Your details', notSigned: 'You have not entered your name and email yet.', signUp: 'Sign up', change: 'Change',
    prayerSettings: 'Prayer times', prayerSettingsWhy: 'City, calculation method, Asr and Hijri calendar.', open: 'Open',
    themeTitle: 'Appearance', themeWhy: 'Colours of the apps: follow the tablet’s setting, always light, or always dark.',
    themeAuto: 'Follow tablet', themeLight: 'Light', themeDark: 'Dark',
    deleteTitle: 'Delete my data',
    deleteWhy: 'Removes your name, email, language, reading place, settings and Notebook notes from this tablet, and removes your sign-up from our list. The saved Mushaf stays on the tablet.',
    deleteBtn: 'Delete my data', deleteSure: 'Are you sure? This cannot be undone.', deleteYes: 'Yes, delete', cancel: 'Cancel',
    copyright: '© 2026 Mutasami Endowment. All rights reserved.',
    credits: 'Credits and sources',
    creditsWhy: 'Where the Quran text, tafsir, data, pictures and fonts in every app come from, and their licences.',
  },
};

const $ = (id) => document.getElementById(id);
const ar = (n) => String(n);          // Western digits (0-9) everywhere, in Arabic too
const store = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};

// ---- Settings from the Start URL ----
const params = new URLSearchParams(location.search);
if (params.has('kiosk')) store.set('app.kiosk', params.get('kiosk') === '1' ? '1' : '0');
if (params.has('idle')) store.set('app.idleMin', String(Math.max(0, parseInt(params.get('idle'), 10) || 0)));
if (params.has('clockidle')) store.set('app.clockIdle', String(Math.max(0, parseInt(params.get('clockidle'), 10) || 0)));
if (params.has('clockwake')) store.set('app.clockWake', params.get('clockwake') === '0' ? '0' : '1');
const KIOSK = store.get('app.kiosk') === '1';
store.set('app.launcher', '1');      // tells the apps to show a Home button that comes back here
// Prayer presets in the Start URL are applied once (and again only if the preset changes),
// so the user's own prayer settings are never overwritten when Fully reloads the Start URL.
const prayerPreset = ['city', 'method', 'asr', 'hijri', 'hijriAdjust', 'midnight', 'shafaq', 'daystart'].map((k) => `${k}=${params.get(k) || ''}`).join('&');
if (window.Prayer && /=[^&]/.test(prayerPreset) && store.get('prayer.preset') !== prayerPreset) {
  Prayer.applyUrlParams(params);
  store.set('prayer.preset', prayerPreset);
}
if (params.get('device')) store.set('app.device', params.get('device').slice(0, 40));
if (!store.get('app.device')) store.set('app.device', `T-${Math.random().toString(36).slice(2, 8)}`);

let lang = store.get('app.lang', 'ar') === 'en' ? 'en' : 'ar';

// ---- Screens ----
let current = 'welcome';
// Which screen shows is kept with its history entry (nav.js): welcome, language, first sign-up and the menu share
// entry 0; My account, and changing the details from there, are steps above it, so Back returns through them.
function show(name, step = false) {
  current = name;
  const state = { d: (Nav.depth() || 0) + (step ? 1 : 0), screen: name };
  const url = location.pathname + location.search;
  if (step) history.pushState(state, '', url); else history.replaceState(state, '', url);
  Nav.mark();
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name === 'lang') {
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('last', b.dataset.lang === lang));
  }
  if (name === 'menu') {
    refreshOffline(); showUser();
    // A new forecast only if the saved one is 30+ minutes old; then the weather tile updates.
    if (window.Weather) Weather.load().then(refreshOffline).catch(() => {});
  }
  if (name === 'welcome') sizeMonthColumn();   // measured only while the welcome screen shows
  if (name === 'welcome' && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (name === 'settings') showSettings();
  if (name === 'email') startEmail();
  Nav.setPlace({ screen: name });
  hourly();
}

// To the menu from any depth.
function toMenu() { if (Nav.depth() > 0) Nav.home(); else show('menu'); }
// One step up from a screen that was opened with show(name, true).
function up(name) { if (Nav.depth() > 0) history.back(); else show(name); }
// After Back, or a return from another page: the screen asked for by nav.js, else the one this entry last showed.
function restore() { if (!Nav.reloading) show(Nav.take() || (history.state && history.state.screen) || 'welcome'); }

function setLang(l) {
  lang = l;
  store.set('app.lang', l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = l === 'ar' ? 'تسامى' : 'Tasāmā';
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[l][el.dataset.t]; });
  // The switch buttons show the language you would switch to.
  document.querySelectorAll('.lang-other').forEach((el) => {
    el.textContent = l === 'ar' ? 'English' : 'العربية';
    el.lang = l === 'ar' ? 'en' : 'ar';
  });
  // The welcome screen's dates and prayer list follow the language too.
  for (const id of ['clock-day', 'clock-dates', 'clock-weather', 'prayer-strip']) {
    const el = $(id);
    if (el) { el.lang = l; el.dir = l === 'ar' ? 'rtl' : 'ltr'; }
  }
  renderApps();
  if (typeof tick === 'function' && $('clock-time')) tick();
  if (typeof sizeMonthColumn === 'function') sizeMonthColumn();
}

function toggleLang() {
  setLang(lang === 'ar' ? 'en' : 'ar');
  $('email-error').textContent = '';
  showUser();
}

const GEAR = '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';

function renderApps() {
  const grid = $('app-grid');
  grid.replaceChildren();
  for (const app of APPS) {
    const a = document.createElement('a');
    a.className = 'app-tile';
    a.href = app.url;
    a.dataset.app = app.id;
    // Classical badge in the app's family colour, a deeper shade in dark mode (launcher.css shows one of the two).
    a.innerHTML = `<span class="app-badge"><img class="badge-light" alt="" src="brand/badges/${app.id}-light.svg"
      onerror="this.onerror=null;this.src='${app.icon}'"><img class="badge-dark" alt="" src="brand/badges/${app.id}-dark.svg"
      onerror="this.onerror=null;this.src='${app.icon}'"></span>
      <div><div class="app-name"></div><div class="app-status"></div></div><span class="app-hint" role="tooltip"></span>`;
    a.querySelector('.app-name').textContent = app.name[lang];
    // The short description is a hint that shows when the pointer rests on the tile (launcher.css), not a line of text.
    a.querySelector('.app-hint').textContent = app.desc[lang];
    a.addEventListener('click', () => a.classList.add('opening'));
    if (!app.settings) { grid.appendChild(a); continue; }
    const cell = document.createElement('div');
    cell.className = 'app-cell';
    const g = document.createElement('a');
    g.className = 'app-gear';
    g.href = app.settings;
    g.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg><span></span>`;
    g.querySelector('span').textContent = T[lang].settings;
    g.setAttribute('aria-label', `${T[lang].settings} · ${app.name[lang]}`);
    cell.append(a, g);
    grid.appendChild(cell);
  }
  refreshOffline();
}

// The Live tile: the last channel (Video tab) or station (Audio tab), from the tab last open.
// How many notes the Notebook holds (notes/notes.js keeps one 'notes.n.<id>' key per note).
function notesStatus() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) if ((localStorage.key(i) || '').startsWith('notes.n.')) n++; } catch (e) { /* ignore */ }
  if (!n) return '';
  if (lang === 'en') return n === 1 ? '1 note' : `${n} notes`;
  return n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتان' : n <= 10 ? `${n} ملاحظات` : `${n} ملاحظة`;
}

function liveStatus() {
  const tv = window.TV ? TV.short(lang) : '';
  const radio = window.Radio ? Radio.short(lang) : '';
  let tab = null;
  try { tab = localStorage.getItem('live.tab'); } catch (e) { /* ignore */ }
  return tab === 'audio' ? (radio || tv) : (tv || radio);
}

function nextPrayerText() {
  if (!window.Prayer) return '';
  try {
    const n = Prayer.now();
    return `${lang === 'ar' ? 'القادمة' : 'Next'}: ${Prayer.prayerName(n.next, lang, n.today)} ${Prayer.formatTime(n.nextTime, lang)}`;
  } catch (e) { return ''; }
}

async function refreshOffline() {
  for (const app of APPS) {
    if (!app.status) continue;
    const el = document.querySelector(`.app-tile[data-app="${app.id}"] .app-status`);
    if (el) el.textContent = app.status();
  }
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
// The tablet's user: { name, email } once they sign up, 'skipped', or null. Kept in localStorage
// key app.user so apps can use it too. Each tablet stays with one user, so it is kept until they
// choose "Delete my data" in Settings; they are asked only once (they can sign up later in Settings).
let session = null;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function afterLanguage() { show(SIGNUP.ask && !session ? 'email' : 'menu'); }

function startEmail() {
  $('email-form').reset();
  if (session && session.email) { $('name-input').value = session.name; $('email-input').value = session.email; }
  $('email-error').textContent = '';
  // Opened from My account it can be cancelled; on the first start it can be skipped.
  $('email-skip').dataset.t = Nav.depth() > 0 ? 'cancel' : 'skip';
  $('email-skip').textContent = T[lang][$('email-skip').dataset.t];
  document.querySelectorAll('#email-form input').forEach((i) => i.removeAttribute('aria-invalid'));
}

function showUser() {
  $('menu-user').textContent = session && session.name ? T[lang].hello(session.name) : '';
}

function showSettings() {
  const signed = session && session.email;
  $('set-user').textContent = signed ? `${session.name} · ${session.email}` : T[lang].notSigned;
  $('set-user').dir = 'auto';
  $('set-signup').textContent = signed ? T[lang].change : T[lang].signUp;
  $('set-confirm').hidden = true;
  $('set-delete').hidden = false;
  showTheme();
}

// Appearance: follow the tablet (default), light or dark, for every app (theme.js).
function showTheme() {
  const m = window.Theme ? Theme.get() : 'auto';
  document.querySelectorAll('#set-theme [data-theme-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeMode === m)));
}

// "Delete my data": the only thing that removes what the user saved. Tablet setup from the Start URL
// (kiosk, idle, tablet name), the queue of rows still to send and the saved Mushaf pages stay.
const KEEP_KEYS = ['app.kiosk', 'app.idleMin', 'app.clockIdle', 'app.clockWake', 'app.launcher', 'app.device', 'app.outbox', 'app.lastStatus', 'quran.pagesVersion'];
function deleteMyData() {
  if (session && session.email) {
    // A sign-up still waiting to be sent is just dropped; one already sent is removed from the sheet.
    const box = readOutbox();
    const kept = box.filter((x) => !(x.kind === 'signup' && x.email === session.email));
    store.set('app.outbox', JSON.stringify(kept));
    if (kept.length === box.length) queueSignup({ kind: 'delete', email: session.email, time: new Date().toISOString(), device: store.get('app.device') });
  }
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    keys.filter((k) => !KEEP_KEYS.includes(k)).forEach((k) => localStorage.removeItem(k));
  } catch (e) { /* ignore */ }
  session = null;
  flushOutbox();
  // Recitations saved in the Quran reader (quran/recite.js, "quran-audio-<reciter>") and the Hadith app's
  // audio (hadith/listen.js, "hadith-audio").
  const restart = () => { Nav.forget(); location.replace('./'); };     // start again: welcome, language, sign-up
  try {
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('quran-audio-') || k === 'hadith-audio').map((k) => caches.delete(k))))
      .then(restart, restart);
  } catch (e) { restart(); }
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
  // Changed email: ask the sheet to drop the old sign-up.
  if (session && session.email && session.email !== email) queueSignup({ kind: 'delete', email: session.email, time: new Date().toISOString(), device: store.get('app.device') });
  session = { name, email };
  store.set('app.user', JSON.stringify(session));
  queueSignup({
    kind: 'signup', name, email, lang, consent: true, time: new Date().toISOString(), device: store.get('app.device'),
    model: deviceInfo.model, android: deviceInfo.android, screen: deviceInfo.screen, inches: deviceInfo.inches,
  });
  document.activeElement.blur();
  if (Nav.depth() > 0) up('settings'); else show('menu');
}

// Sign-ups wait in localStorage (app.outbox) until they reach the Google Sheet, so none are lost offline.
function readOutbox() { try { return JSON.parse(store.get('app.outbox', '[]')) || []; } catch (e) { return []; } }
function queueSignup(entry) {
  // Only the newest tablet status is worth sending: drop older ones still waiting.
  const box = entry.kind === 'tablet' ? readOutbox().filter((e) => e.kind !== 'tablet') : readOutbox();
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

// ---- Tablet details (no personal data) ----
// Read once at start; sent with each sign-up and in the hourly status row. Android counts screen
// sizes in "dp" of about 1/160 inch, so the diagonal in CSS pixels / 160 estimates the screen in inches.
let deviceInfo = {};
async function readDevice() {
  const info = {};
  const ua = navigator.userAgent;
  const m = ua.match(/Android ([\d.]+);\s*([^;)]+)?/);
  info.android = m ? m[1] : '';
  info.model = m && m[2] && m[2] !== 'K' ? m[2].replace(/\s*Build\/.*$/, '').trim() : '';
  try {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      const h = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']);
      if (h.model) info.model = h.model;
      if (h.platformVersion && navigator.userAgentData.platform === 'Android') info.android = h.platformVersion;
      if (!info.android) info.platform = navigator.userAgentData.platform;
    }
  } catch (e) { /* not offered */ }
  if (!m && !info.platform) info.platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const w = screen.width, h = screen.height, dpr = window.devicePixelRatio || 1;
  info.screen = `${Math.max(w, h)}x${Math.min(w, h)}`;
  info.pixels = `${Math.round(Math.max(w, h) * dpr)}x${Math.round(Math.min(w, h) * dpr)}`;
  info.dpr = Math.round(dpr * 100) / 100;
  info.inches = Math.round((Math.hypot(w, h) / 160) * 10) / 10;
  info.orientation = (screen.orientation && screen.orientation.type) || (w > h ? 'landscape' : 'portrait');
  info.memoryGB = navigator.deviceMemory || '';
  info.cores = navigator.hardwareConcurrency || '';
  try {
    const est = await navigator.storage.estimate();
    info.storageUsedMB = Math.round(est.usage / 1048576);
    info.storageQuotaMB = Math.round(est.quota / 1048576);
  } catch (e) { /* not offered */ }
  try {
    const b = await navigator.getBattery();
    info.battery = Math.round(b.level * 100);
    info.charging = b.charging;
  } catch (e) { /* not offered */ }
  // Fully Kiosk's JavaScript interface (Settings -> Advanced Web Settings -> Enable JavaScript Interface).
  if (window.fully) {
    const call = (fn) => { try { return typeof window.fully[fn] === 'function' ? window.fully[fn]() : ''; } catch (e) { return ''; } };
    info.fullyId = call('getDeviceId');
    info.fullyName = call('getDeviceName');
    if (info.battery === undefined) info.battery = call('getBatteryLevel');
    if (!info.android) info.android = call('getAndroidVersion');
  }
  return info;
}

async function mushafPagesSaved() {
  const app = APPS.find((a) => a.offline);
  try { return app && (await caches.has(app.offline.cache)) ? (await (await caches.open(app.offline.cache)).keys()).length : 0; } catch (e) { return ''; }
}

async function sendStatus() {
  if (!SIGNUP.statusEveryMinutes) return;
  const last = parseInt(store.get('app.lastStatus', '0'), 10) || 0;
  if (Date.now() - last < SIGNUP.statusEveryMinutes * 60000) return;
  store.set('app.lastStatus', String(Date.now()));
  deviceInfo = await readDevice();
  queueSignup({
    kind: 'tablet', time: new Date().toISOString(), device: store.get('app.device'), kiosk: KIOSK, lang,
    mushafPages: await mushafPagesSaved(), online: navigator.onLine, ...deviceInfo,
  });
}

// ---- Current weather, the fifth line under the dates on the welcome screen ----
// Uses the weather app's saved forecast for the prayer city (weather-core.js): icon, temperature and conditions,
// e.g. "☀ 24° · صحو". Hidden when there is no forecast yet (first start offline). Weather.load() only goes online
// when the saved forecast is 30+ minutes old.
function showWeatherLine() {
  const line = $('clock-weather-line');
  if (!line) return;
  const c = window.Weather && window.Prayer ? Weather.forPlace() : null;
  if (!c || !c.data || !c.data.current) { line.hidden = true; return; }
  const cur = c.data.current;
  const span = $('clock-weather');
  span.innerHTML = Weather.icon(cur.weather_code, cur.is_day !== 0);
  span.append(`${Math.round(cur.temperature_2m)}° · ${Weather.text(cur.weather_code, lang)}`);
  line.hidden = false;
}
function refreshWeatherLine() {
  showWeatherLine();
  if (window.Weather && window.Prayer) Weather.load().then(showWeatherLine).catch(() => {});
}

// ---- Clock and dates on the welcome screen ----
// The two dates are a grid of day | month | year. The month column is set to the widest of all Hijri and Gregorian
// month names in the chosen language (in em, so it scales with the text), so both rows line up like a table and the
// layout does not shift from month to month. Measured once per language and again when the fonts have loaded.
function sizeMonthColumn() {
  const box = $('clock-dates');
  if (!box) return;
  const greg = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 15))));
  const hijri = window.Prayer ? Prayer.HIJRI_MONTHS[lang === 'ar' ? 'ar' : 'en'] : [];
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
  box.appendChild(probe);
  let widest = 0;
  for (const name of [...greg, ...hijri]) { probe.textContent = name; widest = Math.max(widest, probe.getBoundingClientRect().width); }
  const em = parseFloat(getComputedStyle(box).fontSize);
  probe.remove();
  if (widest > 0 && em > 0) box.style.setProperty('--month-w', `${(widest / em + 0.05).toFixed(3)}em`);
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeMonthColumn);
function setDates(h, g) {
  ['d', 'm', 'y'].forEach((k, i) => { $(`clock-hijri-${k}`).textContent = h[i]; $(`clock-greg-${k}`).textContent = g[i]; });
}

function tick() {
  const now = new Date();
  const fmt = (loc, opts) => { try { return new Intl.DateTimeFormat(loc, opts).format(now); } catch (e) { return ''; } };
  $('clock-time').textContent = fmt(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', { hour: 'numeric', minute: '2-digit' });
  if (!window.Prayer) {
    $('clock-day').textContent = fmt('ar-SA', { weekday: 'long' });
    const h = (o) => fmt('ar-SA-u-ca-islamic-umalqura-nu-latn', o).replace(/\s*هـ$/, '');
    const g = (o) => fmt('ar-SA-u-ca-gregory-nu-latn', o);
    setDates([h({ day: 'numeric' }), h({ month: 'long' }), h({ year: 'numeric' })], [g({ day: 'numeric' }), g({ month: 'long' }), g({ year: 'numeric' })]);
    return;
  }
  try {
    // The big clock uses the chosen city's time zone and 12/24-hour setting, like the prayer times,
    // so it is right even if a tablet's own time zone is set wrong (the time itself comes from the tablet).
    $('clock-time').textContent = Prayer.formatTime(now, lang);
    $('clock-time').dir = lang === 'ar' ? 'rtl' : 'ltr';   // Arabic: ص/م on the left of the time
    // Hijri date in the calendar chosen in the prayer times settings (Umm al-Qura by default).
    // Shown in the chosen language only.
    const L = lang;
    // The day is its own line. It follows the Hijri date, so with "day starts at Maghrib" it turns over at Maghrib too.
    $('clock-day').textContent = Prayer.hijriNow(now, L, { weekday: 'long' }).replace(/[،,]\s*$/, '');
    // Day, month and year in their own columns; no هـ / AH after the Hijri year (Suhail's wish).
    const h = (o) => Prayer.hijriNow(now, L, o).replace(/\s*(هـ|AH)$/, '');
    const g = (o) => Prayer.gregText(now, L, o);
    setDates([h({ day: 'numeric' }), h({ month: 'long' }), h({ year: 'numeric' })], [g({ day: 'numeric' }), g({ month: 'long' }), g({ year: 'numeric' })]);
    showWeatherLine();
    const s = Prayer.getSettings();
    const n = Prayer.now(s, now);
    // The running prayer's end is counted down in its row of the list (after Isha the list shows tomorrow).
    const ce = Prayer.currentEnd(n, now, Prayer.SPAN_END);
    const cells = $('prayer-cells');
    cells.replaceChildren();
    for (const p of Prayer.LIST) {
      const li = document.createElement('li');
      if (p === n.next) li.className = 'next';
      li.innerHTML = '<span class="pc-name"></span><span class="pc-time"></span>';
      li.querySelector('.pc-name').textContent = Prayer.prayerName(p, L, n.listDay);
      li.querySelector('.pc-name').prepend(Object.assign(document.createElement('i'), { className: `p-dot ${p}` }));   // colour as on the prayer clock
      li.querySelector('.pc-time').textContent = Prayer.formatTime(n.listTimes[p], L, s);
      // Name, start time, then when its time ends, all on one line (see Prayer.SPAN_END).
      const end = Prayer.SPAN_END[p];
      const sub = document.createElement('span');
      sub.className = 'pc-end';
      if (end) {
        sub.textContent = `${L === 'ar' ? 'حتى' : 'until'} ${Prayer.formatTime(n.listTimes[end], L, s)}`;
        if (ce && !n.tomorrow && ce.prayer === p) {
          const left = document.createElement('b');
          left.textContent = ` · ${Prayer.formatIn(ce.ms, L)}`;
          sub.appendChild(left);
        }
      }
      li.appendChild(sub);
      cells.appendChild(li);
    }
    // List and clock take turns in the same place (see showPrayerTurn); the layout gives them the room (launcher.css: .clock-mode)
    $('prayer-clock').innerHTML = PrayerClock.svg(n, s, L, now) + PrayerClock.legend(L);
    $('screen-welcome').classList.add('clock-mode');
    showPrayerTurn();
    $('prayer-strip').hidden = false;
  } catch (e) { $('prayer-strip').hidden = true; $('screen-welcome').classList.remove('clock-mode'); }
}

// Welcome screen: the prayer clock and the list of times take turns every PRAYER_CYCLE seconds
// (default 7; ?cycle=N in the Start URL changes it, ?cycle=0 keeps the clock showing). It starts on the clock.
const PRAYER_CYCLE = params.has('cycle') ? Math.max(0, Number(params.get('cycle')) || 0) : 7;
let prayerTurnClock = true;
function showPrayerTurn() {
  $('prayer-clock').classList.toggle('off', !prayerTurnClock);
  $('prayer-cells').classList.toggle('off', prayerTurnClock);
}
if (PRAYER_CYCLE > 0) {
  setInterval(() => {
    if (current !== 'welcome' || document.hidden) return;
    prayerTurnClock = !prayerTurnClock;
    showPrayerTurn();
  }, PRAYER_CYCLE * 1000);
}

// ---- Kiosk mode: site updates ----
// Left on the welcome screen, or locked on the menu, the page loads again about once an hour, so updates to the site
// reach the tablet. It comes back as it was (Nav.resume). Idle time and waking: lock.js.
let hourlyTimer = null;
function hourly() {
  clearTimeout(hourlyTimer);
  if (KIOSK) hourlyTimer = setTimeout(() => {
    if (navigator.onLine && (current === 'welcome' || (current === 'menu' && ScreenLock.isOn()))) location.reload(); else hourly();
  }, 60 * 60000);
}

// ---- Offline: this page, and the Quran reader's files before it is first opened ----
function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
  navigator.serviceWorker.register('quran/sw.js', { scope: 'quran/' }).catch(() => {});
}

// ---- Start ----
// First visit: language, then name and email. After that the tablet's user goes straight to the apps.
function leaveWelcome() { if (store.get('app.langChosen') === '1') afterLanguage(); else show('lang'); }
$('screen-welcome').addEventListener('click', (e) => { if (!e.target.closest('#welcome-lang')) leaveWelcome(); });
// Locked while the welcome screen showed: unlocking opens the menu, never the welcome screen again.
window.addEventListener('screenlock', () => { if (current === 'welcome') leaveWelcome(); });
// The lock's language button (lock.js): this page changes in place.
window.addEventListener('locklang', (e) => { e.preventDefault(); toggleLang(); if (current === 'settings') showSettings(); });
$('welcome-lang').addEventListener('click', toggleLang);
document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.lang); store.set('app.langChosen', '1'); afterLanguage(); }));
$('email-form').addEventListener('submit', submitEmail);
$('email-skip').addEventListener('click', () => {
  // Opened from My account: leave their details as they were.
  if (Nav.depth() > 0) return up('settings');
  session = 'skipped'; store.set('app.user', '"skipped"'); show('menu');
});
window.addEventListener('online', flushOutbox);
setInterval(flushOutbox, 10 * 60000);
$('menu-lang').addEventListener('click', toggleLang);
$('menu-settings').addEventListener('click', () => show('settings', true));
$('settings-back').addEventListener('click', toMenu);
$('settings-lang').addEventListener('click', () => { toggleLang(); showSettings(); });
$('set-signup').addEventListener('click', () => show('email', true));
$('set-delete').addEventListener('click', () => { $('set-confirm').hidden = false; $('set-delete').hidden = true; });
$('set-delete-no').addEventListener('click', showSettings);
document.querySelectorAll('#set-theme [data-theme-mode]').forEach((b) => b.addEventListener('click', () => {
  if (window.Theme) Theme.set(b.dataset.themeMode);
  showTheme();
}));
$('set-delete-yes').addEventListener('click', deleteMyData);
// The light/dark button in the bars (theme.js) changes the theme too: keep My account's choice in step.
window.addEventListener('themechange', showTheme);
$('email-lang').addEventListener('click', toggleLang);
document.addEventListener('contextmenu', (e) => e.preventDefault());
// The Quran reader was left by Android's Back gesture (a page turn begun at the screen's edge), not by its
// Home button: reopen it at the page being read (viewer/app.js, setupBackGuard).
window.addEventListener('pageshow', (e) => {
  let away = false;
  try { away = sessionStorage.getItem('quran.backAway') === '1'; sessionStorage.removeItem('quran.backAway'); } catch (err) { /* ignore */ }
  const nav = performance.getEntriesByType('navigation')[0];
  if (away && (e.persisted || (nav && nav.type === 'back_forward'))) { location.href = 'quran/'; return; }
  // Or the reader crashed while being read and the kiosk browser reloaded the Start URL: reopen it, but not
  // twice within RECOVER_GAP_MS, so a page that keeps crashing can't trap the tablet in a loop.
  const RECOVER_MS = 60000, RECOVER_GAP_MS = 120000;
  const openAt = Number(store.get('quran.openAt')) || 0, last = Number(store.get('quran.recoveredAt')) || 0;
  store.set('quran.openAt', '');
  if (openAt && Date.now() - openAt < RECOVER_MS && Date.now() - last > RECOVER_GAP_MS) {
    store.set('quran.recoveredAt', String(Date.now()));
    location.href = 'quran/';
  }
});
window.addEventListener('pageshow', (e) => {
  // Coming back with the browser's back/forward cache: drop the "opening" look on the tile.
  if (!e.persisted) return;
  document.querySelectorAll('.app-tile.opening').forEach((t) => t.classList.remove('opening'));
  restore();
});
window.addEventListener('popstate', restore);

setLang(lang);
tick();
setInterval(tick, 15000);
refreshWeatherLine();
setInterval(refreshWeatherLine, 10 * 60000);   // fetches only when the saved forecast is 30+ minutes old
setupOffline();
readDevice().then((d) => { deviceInfo = d; }).catch(() => {});
setTimeout(sendStatus, 20000);                 // after the page settles (and the Mushaf count is known)
setInterval(sendStatus, 5 * 60000);
flushOutbox();
// The tablet's user, kept until they delete their data.
try { const u = JSON.parse(store.get('app.user', 'null')); if (u === 'skipped' || (u && u.email)) session = u; } catch (e) { /* ignore */ }
// Coming back from an app (its Home button, or Back): the menu, or the screen left. Opened afresh: the welcome screen.
// "./#menu" and "./#account" are for apps that were opened by their own address, with no start screen behind them.
const asked = { '#menu': 'menu', '#account': 'settings' }[location.hash];
const arrival = performance.getEntriesByType('navigation')[0];
if (asked) { Nav.take(); show(asked); }
else if (arrival && arrival.type === 'back_forward') restore();
else {
  // Opened afresh: the welcome screen. Loaded again while the app was open (the kiosk browser may do that on wake):
  // back to the page or screen that was open. Locked meanwhile, it stays locked (lock.js).
  const at = Nav.take() || Nav.resume();
  const name = typeof at === 'string' ? at : at && at.screen;
  if (at && at.url) {
    show('menu');                      // what Home and Back return to
    Nav.setPlace(at);
    setTimeout(() => document.documentElement.classList.remove('nav-arriving'), 4000);   // if it does not open
    store.set('quran.openAt', '');
    history.pushState(null, '');         // its own entry: a page still loading would otherwise be replaced by the next
    location.replace(at.url);
  } else if (name === 'settings') { show('menu'); show('settings', true); } else show(name || 'welcome');
  if (!(at && at.url)) document.documentElement.classList.remove('nav-arriving');
}
if (asked || (arrival && arrival.type === 'back_forward')) document.documentElement.classList.remove('nav-arriving');

// The waqf logo drifts slowly around the welcome screen and bounces off the edges (about 25 px a second).
// It runs only while the welcome screen is showing and the page is visible; with reduced motion it rests in the bottom corner.
(function drift() {
  const logo = $('welcome-logo'), screen = $('screen-welcome');
  if (!logo || !screen) return;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = 25;
  let x = -1, y = -1, dx = SPEED * 0.8, dy = SPEED * 0.6, last = 0, lastCheck = 0;
  const strip = $('prayer-strip');
  const bounds = () => ({ w: screen.clientWidth - logo.offsetWidth, h: screen.clientHeight - logo.offsetHeight });
  const place = () => { logo.style.transform = `translate(${x}px, ${y}px)`; };
  function rest() { const b = bounds(); x = Math.max(0, b.w - 24); y = Math.max(0, b.h - 24); place(); }
  function step(t) {
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    if (screen.classList.contains('active') && !document.hidden) {
      const b = bounds();
      if (x < 0) { x = Math.random() * Math.max(0, b.w); y = b.h * (0.55 + Math.random() * 0.4); }
      x += dx * dt; y += dy * dt;
      if (x <= 0) { x = 0; dx = Math.abs(dx); } else if (x >= b.w) { x = Math.max(0, b.w); dx = -Math.abs(dx); }
      if (y <= 0) { y = 0; dy = Math.abs(dy); } else if (y >= b.h) { y = Math.max(0, b.h); dy = -Math.abs(dy); }
      place();
      // Fade while passing over the prayer clock or list, so their labels stay easy to read (design review).
      if (t - lastCheck > 250) {
        lastCheck = t;
        const r = logo.getBoundingClientRect(), c = strip && !strip.hidden ? strip.getBoundingClientRect() : null;
        logo.classList.toggle('over', !!c && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top);
      }
    }
    requestAnimationFrame(step);
  }
  if (still) { const go = () => logo.complete ? rest() : logo.addEventListener('load', rest, { once: true }); go(); addEventListener('resize', rest); }
  else requestAnimationFrame(step);
})();
