// ------------------------------------------------------------------
// Quran Reader App
// Swipes through the 604 page files in Pages/ (001.html ... 604.html). Each page is loaded into
// a shadow root so its own styles stay contained, and scaled to fit. Page/surah/juz metadata
// comes from data/app_index.js and ayah text from data/quran_text.js (build_app_data.py).
// ------------------------------------------------------------------

const TOTAL_PAGES = 604;
const PAGE_W = 1816;
const PAGE_H = 2609;
const KEEP_LOADED = 4;          // pages kept in memory on each side of the current one
const INDEX = window.QURAN_INDEX;

const $ = (id) => document.getElementById(id);
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
// All numbers in the app use Western digits (0-9), in Arabic too. Only the ayah-end marker ﴿١﴾
// in Quran text keeps Arabic-Indic digits, as in the Mushaf.
const ar = (n) => String(n);
const ayahDigits = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);

// ------------------------------------------------------------------
// 0. Language and kiosk settings, chosen on the start screen (../) and shared through localStorage:
//    app.lang     'ar' (default) or 'en': the buttons and menus; the Mushaf itself is always Arabic.
//    app.kiosk    '1' on the kiosk tablets: hides links and buttons that leave or break the app,
//                 saves the whole Mushaf for offline reading, and returns to the start screen when idle.
//    app.idleMin  minutes without a touch before returning to the start screen (kiosk; default 10).
//    app.launcher '1' when the start screen exists: shows the Home button.
// Review link (https://app.mutasami.sa/review/, which opens ?review=1): the reader on its own, for people
// asked to review it. No Home button, no kiosk behaviour, no prayer-time alerts. Kept for the browser tab
// in sessionStorage 'app.review', so it survives the Credits page and the language switch; ?review=0 ends it.
// ?lang=ar|en (any time) sets the language, so a review link can open in English.
// ------------------------------------------------------------------
const setting = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const REVIEW = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('lang') === 'ar' || q.get('lang') === 'en') localStorage.setItem('app.lang', q.get('lang'));
    if (q.has('review')) {
      if (q.get('review') === '0') sessionStorage.removeItem('app.review'); else sessionStorage.setItem('app.review', '1');
    }
    return sessionStorage.getItem('app.review') === '1';
  } catch (e) { return false; }
})();
const EN = setting('app.lang') === 'en';
const KIOSK = !REVIEW && setting('app.kiosk') === '1';
const FROM_LAUNCHER = !REVIEW && setting('app.launcher') === '1';
const IDLE_MIN = KIOSK ? (parseInt(setting('app.idleMin', '10'), 10) || 0) : 0;
const tx = (arText, enText) => (EN ? enText : arText);
const num = (n) => (EN ? String(n) : ar(n));
const surahNameAr = (id) => INDEX.surahs[id - 1].name;
const surahName = (id) => (EN ? INDEX.surahs[id - 1].tr : surahNameAr(id));
const surahTitle = (id) => tx(`سورة ${surahNameAr(id)}`, `Surah ${INDEX.surahs[id - 1].tr}`);

function applyLanguage() {
  document.documentElement.lang = EN ? 'en' : 'ar';
  document.documentElement.dir = EN ? 'ltr' : 'rtl';
  if (!EN) return;              // index.html is written in Arabic
  document.querySelectorAll('[data-en]').forEach((el) => { el.textContent = el.dataset.en; });
  document.querySelectorAll('[data-en-html]').forEach((el) => { el.innerHTML = el.dataset.enHtml; });
  document.querySelectorAll('[data-en-title]').forEach((el) => { el.title = el.dataset.enTitle; });
  document.querySelectorAll('[data-en-placeholder]').forEach((el) => { el.placeholder = el.dataset.enPlaceholder; });
  document.querySelectorAll('[data-en-aria]').forEach((el) => el.setAttribute('aria-label', el.dataset.enAria));
}

function applyKiosk() {
  if (!KIOSK) return;
  document.body.classList.add('kiosk');
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Back to the start screen's welcome page after IDLE_MIN minutes without a touch (kiosk only).
function setupIdle() {
  if (!(IDLE_MIN > 0 && FROM_LAUNCHER)) return;
  let timer = null;
  const reset = () => {
    clearTimeout(timer);
    // Not while the whole Mushaf is downloading, or while a recitation plays or downloads (recite.js).
    timer = setTimeout(() => { if (!downloading && !(window.Recite && Recite.busy())) Nav.sleep(); else reset(); }, IDLE_MIN * 60000);
  };
  ['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
  reset();
}

// ------------------------------------------------------------------
// 1. IndexedDB Helper for Bookmarks
// ------------------------------------------------------------------
const DB_NAME = 'QuranReaderDB';
const DB_VERSION = 1;
let db = null;

function initDB() {
  return new Promise((resolve) => {
    let request;
    try { request = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return resolve(null); }
    request.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('bookmarks')) {
        // id is "p:<page>" for a page bookmark, "a:<surah>:<ayah>" for an ayah bookmark.
        d.createObjectStore('bookmarks', { keyPath: 'id' });
      }
    };
    request.onsuccess = (e) => { db = e.target.result; resolve(db); };
    request.onerror = () => resolve(null);   // private windows etc.: run without bookmarks storage
  });
}

function dbRequest(mode, fn) {
  if (!db) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const store = db.transaction('bookmarks', mode).objectStore('bookmarks');
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const getBookmark = (id) => dbRequest('readonly', (s) => s.get(id));
const getBookmarks = () => dbRequest('readonly', (s) => s.getAll()).then((r) => r || []);
const putBookmark = (bm) => dbRequest('readwrite', (s) => s.put(bm));
const deleteBookmark = (id) => dbRequest('readwrite', (s) => s.delete(id));

async function toggleBookmark(bm) {
  if (!db) return toast(tx('لا يمكن الحفظ في هذا المتصفح', 'Bookmarks cannot be saved in this browser'));
  if (await getBookmark(bm.id)) {
    await deleteBookmark(bm.id);
    toast(tx('تمت إزالة العلامة', 'Bookmark removed'));
  } else {
    await putBookmark({ ...bm, timestamp: new Date().toISOString() });
    toast(tx('تم الحفظ', 'Bookmarked'));
  }
  refreshBookmarkButton();
  renderBookmarks();
}

// ------------------------------------------------------------------
// 2. Small persistence helpers (last page read)
// ------------------------------------------------------------------
function loadLastPage() {
  try { return parseInt(localStorage.getItem('quran.lastPage'), 10) || 1; } catch (e) { return 1; }
}
function saveLastPage(p) {
  try { localStorage.setItem('quran.lastPage', String(p)); } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------
// 3. Page metadata
// ------------------------------------------------------------------
function pageSurah(p) {
  // The last surah that starts on this page, otherwise the one continuing onto it.
  const info = INDEX.pages[p - 1];
  const starting = info.surahs.filter((s) => INDEX.surahs[s - 1].page === p &&
    !(s === info.first[0] && info.first[1] !== 1));
  return starting.length ? starting[starting.length - 1] : info.surahs[0];
}

function pageLabel(p) {
  const info = INDEX.pages[p - 1];
  return { surah: surahTitle(pageSurah(p)), juz: tx(`الجزء ${ar(info.juz)}`, `Juz ${info.juz}`), hizb: Math.ceil(info.hq / 4) };
}

// ------------------------------------------------------------------
// 4. Swiper Controller
// ------------------------------------------------------------------
let swiper = null;
let spread = false;             // two pages side by side on wide screens
let currentPage = 1;
let focusPage = null;           // page the reader jumped to; wins over the right-hand page of a spread

function isSpreadLayout() {
  const r = $('reader').getBoundingClientRect();
  return r.width / r.height > 1.15;
}

function goToPage(p, speed = 0) {
  p = Math.min(TOTAL_PAGES, Math.max(1, p | 0));
  focusPage = p;
  let idx = p - 1;
  if (spread) idx -= idx % 2;   // snap to the right-hand page of the pair
  swiper.slideTo(idx, speed);
  if (speed === 0) onPageChange();
}

function visiblePages() {
  const first = swiper.activeIndex + 1;
  return spread && first < TOTAL_PAGES ? [first, first + 1] : [first];
}

function onPageChange() {
  const pages = visiblePages();
  currentPage = pages.includes(focusPage) ? focusPage : pages[0];
  focusPage = currentPage;
  const lbl = pageLabel(currentPage);
  $('surah-title').textContent = lbl.surah;
  $('juz-title').textContent = lbl.juz;
  $('page-num').textContent = `${tx('صفحة', 'Page')} ${pages.map(num).join('–')}`;
  $('page-slider').value = currentPage;
  document.title = `${lbl.surah} – ${tx('صفحة', 'Page')} ${num(currentPage)}`;
  history.replaceState(history.state, '', `#page=${currentPage}`);   // keep setupBackGuard's mark
  saveLastPage(currentPage);
  refreshBookmarkButton();

  // The visible pages and their neighbours are needed now. In ordinary reading they are already there, because
  // prepareAhead() built them after the last turn, so nothing heavy runs while the page is moving.
  const step = spread ? 2 : 1;
  loadRange(pages[0] - step, pages[pages.length - 1] + step);
  prepareAhead();
}

function loadRange(lo, hi) {
  for (let p = Math.max(1, lo); p <= Math.min(TOTAL_PAGES, hi); p++) loadPageContent(p);
}

// Building a page (about 500 KB of outlines) takes long enough on a tablet to make a turn stutter. So once the
// page has come to rest, load one step further each way, one page at a time, and release the far ones.
const REST_MS = 250;
let aheadTimer = null;
let fingerDown = false;
function prepareAhead(wait = REST_MS) {
  clearTimeout(aheadTimer);
  aheadTimer = setTimeout(async () => {
    if (fingerDown || swiper.animating) return prepareAhead();
    const pages = visiblePages(), last = pages[pages.length - 1], step = spread ? 2 : 1;
    const far = [...loaded.keys()].find((p) => p < pages[0] - KEEP_LOADED || p > pages[0] + KEEP_LOADED + 1);
    const next = [];
    for (let d = step + 1; d <= step * 2; d++) next.push(last + d, pages[0] - d);
    const p = next.find((n) => n >= 1 && n <= TOTAL_PAGES && !loaded.has(n) && !pending.has(n) && !failed.has(n));
    if (p) await loadPageContent(p); else if (far) unloadPage(far); else return;
    prepareAhead(50);
  }, wait);
}

function applyLayout() {
  const want = isSpreadLayout();
  if (want !== spread) {
    const keep = currentPage;
    spread = want;
    swiper.params.slidesPerView = spread ? 2 : 1;
    swiper.params.slidesPerGroup = spread ? 2 : 1;
    swiper.update();
    goToPage(keep);
  }
  for (const p of loaded.keys()) fitPage(p);
}

function showFileWarning() {
  // Opened by double-clicking index.html: the browser blocks loading Pages/ from file://.
  const box = document.createElement('div');
  box.className = 'file-warning';
  box.innerHTML = `<div class="help-card">
    <h2>يجب تشغيل التطبيق عبر الخادم المحلي</h2>
    <p>فُتح الملف مباشرةً من المجلد، والمتصفح يمنع تحميل صفحات المصحف بهذه الطريقة.</p>
    <p>شغّل هذا الأمر في الطرفية، وسيفتح التطبيق تلقائيًا:</p>
    <code>python viewer/serve.py</code>
    <p>أو افتح هذا العنوان إذا كان الخادم يعمل:</p>
    <code>http://127.0.0.1:8000/index.html</code>
  </div>`;
  document.body.appendChild(box);
}

// A menu switch that shows/hides a layer of every page through a CSS variable on <body>
// (inherited into the pages' shadow roots, see PAGE_EXTRA_CSS). Remembered per device.
function setupLayerSwitch(inputId, storageKey, cssVar, name) {
  const box = $(inputId);
  const apply = (on) => document.body.style.setProperty(cssVar, on ? 'block' : 'none');
  let on = true;
  try { on = localStorage.getItem(storageKey) !== '0'; } catch (e) { /* ignore */ }
  box.checked = on;
  apply(on);
  box.addEventListener('change', () => {
    apply(box.checked);
    try { localStorage.setItem(storageKey, box.checked ? '1' : '0'); } catch (e) { /* ignore */ }
    toast(`${name}: ${box.checked ? tx('ظاهر', 'on') : tx('مخفي', 'off')}`);
  });
}

// The ruku/khatm radio group: at most one of "standard" / "pagetheme" / "ramadan" is shown at a
// time (or neither, for "none"). Every page already carries all three marker layers (see
// build_pages.py); this only switches which one is visible, through the same
// CSS-variable-on-<body> mechanism as setupLayerSwitch, so it also reaches every page's shadow root
// (see PAGE_EXTRA_CSS).
const KHATM_LABEL = EN
  ? { none: 'No markers', standard: 'Ruku markers', pagetheme: 'Page-end markers', ramadan: 'Ramadan khatm' }
  : { none: 'لا شيء', standard: 'علامات الركوع', pagetheme: 'علامات نهاية الصفحة', ramadan: 'ختمة رمضان' };
function setupKhatmRadio() {
  const radios = [...document.querySelectorAll('input[name="khatm-mode"]')];
  const apply = (mode) => {
    document.body.style.setProperty('--standard-display', mode === 'standard' ? 'block' : 'none');
    document.body.style.setProperty('--pagetheme-display', mode === 'pagetheme' ? 'block' : 'none');
    document.body.style.setProperty('--ramadan-display', mode === 'ramadan' ? 'block' : 'none');
  };
  let mode = 'none';
  try { mode = localStorage.getItem('quran.khatmMode') || 'none'; } catch (e) { /* ignore */ }
  if (!(mode in KHATM_LABEL)) mode = 'none';
  (radios.find((r) => r.value === mode) || radios[0]).checked = true;
  apply(mode);
  radios.forEach((r) => r.addEventListener('change', () => {
    if (!r.checked) return;
    apply(r.value);
    try { localStorage.setItem('quran.khatmMode', r.value); } catch (e) { /* ignore */ }
    toast(KHATM_LABEL[r.value]);
  }));
}

// How to use: the shared help page (../help/help.js, which also adds the "?" button to the top bar).
// It opens from the Index's "How to use" link too, and by itself the first time the reader opens.
function setupHelp() {
  const open = () => { if (window.Help) Help.open('quran'); };
  $('help-open').addEventListener('click', () => { closeDrawer(); open(); });
  let seen = false;
  try { seen = localStorage.getItem('quran.helpSeen') === '1'; } catch (e) { /* ignore */ }
  if (!seen) {
    try { localStorage.setItem('quran.helpSeen', '1'); } catch (e) { /* ignore */ }
    // help.js loads with defer, like this file, so it is ready once the page has loaded.
    if (window.Help) open(); else window.addEventListener('load', open, { once: true });
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  applyLanguage();
  if (location.protocol === 'file:') return showFileWarning();
  applyKiosk();
  await initDB();

  const wrapper = $('swiper-wrapper');
  for (let i = 1; i <= TOTAL_PAGES; i++) {
    const slide = document.createElement('div');
    slide.className = 'swiper-slide';
    slide.dataset.page = i;
    slide.innerHTML = `<div class="page-wrapper" id="page-slot-${i}"></div>`;
    wrapper.appendChild(slide);
  }

  spread = isSpreadLayout();
  const hashPage = parseInt((location.hash.match(/page=(\d+)/) || [])[1], 10);
  const startPage = hashPage || loadLastPage();

  // Swiper configured for RTL Quran reading: swiping right moves to the next page.
  swiper = new Swiper('#reader', {
    rtl: true,
    slidesPerView: spread ? 2 : 1,
    slidesPerGroup: spread ? 2 : 1,
    spaceBetween: 0,
    keyboard: { enabled: false },
    on: { slideChange: () => onPageChange(), resize: () => applyLayout() },
  });
  goToPage(startPage);

  // prepareAhead() waits while a finger is on the screen. (Not Swiper's touchEnd: it can be missing after a cancelled touch.)
  $('reader').addEventListener('touchstart', () => { fingerDown = true; }, { passive: true, capture: true });
  ['touchend', 'touchcancel'].forEach((ev) => window.addEventListener(ev, (e) => { fingerDown = e.touches.length > 0; }, { passive: true, capture: true }));

  new ResizeObserver(() => applyLayout()).observe($('reader'));
  window.addEventListener('resize', () => applyLayout());

  $('bookmark-btn').addEventListener('click', () =>
    toggleBookmark({ id: `p:${currentPage}`, page: currentPage, type: 'page' }));
  $('next-btn').addEventListener('click', () => swiper.slideNext());
  $('prev-btn').addEventListener('click', () => swiper.slidePrev());
  $('page-slider').addEventListener('input', (e) => {
    $('page-num').textContent = `${tx('صفحة', 'Page')} ${num(e.target.value)}`;
  });
  $('page-slider').addEventListener('change', (e) => goToPage(+e.target.value));

  setupDrawer();
  setupSheet();
  setupKeyboard();
  setupHelp();
  setupKhatmRadio();
  setupLayerSwitch('theme-toggle', 'quran.showThemes', '--theme-display', tx('التلوين الموضوعي', 'Thematic colours'));
  setupOffline();
  setupTafsir();
  setupTafsirSheet();
  setupIdle();
  setupFullScreen();
  setupBackGuard();
  $('lang-btn').addEventListener('click', () => {
    try { localStorage.setItem('app.lang', EN ? 'ar' : 'en'); } catch (e) { /* ignore */ }
    // Drop ?lang= so it doesn't undo the switch; the page number is kept in the #hash.
    const u = new URL(location.href); u.searchParams.delete('lang');
    history.replaceState(history.state, '', u.href); location.reload();
  });
  if (FROM_LAUNCHER) {
    $('home-btn').hidden = false;
    $('home-btn').addEventListener('click', goHome);
  }
  window.addEventListener('hashchange', () => {
    const p = parseInt((location.hash.match(/page=(\d+)/) || [])[1], 10);
    if (p && p !== currentPage) goToPage(p);
  });
});

// ------------------------------------------------------------------
// 5. Page Fetching, Scaling & Ayah Interaction
// ------------------------------------------------------------------
const loaded = new Map();       // page -> { host, root }
const pending = new Map();      // page -> Promise
const failed = new Set();       // pages that did not load: prepareAhead() leaves them until they are turned to

const MARKER_LABEL_OLD_H = 44;  // px, the rak'ah labels' height in the page files (compose_page.py)
const MARKER_LABEL_H = 58;      // px, the height the reader shows them at

const PAGE_EXTRA_CSS = `
  .text * { pointer-events: none; }            /* glyphs sit above the ayah outlines: let taps through */
  .text .ayahPolygon { pointer-events: all; cursor: pointer; transition: fill-opacity .15s; }
    /* Ruku/khatm marker layers: every page carries all three, the radio group sets
     --standard-display / --pagetheme-display / --ramadan-display on <body> so at most one shows.
     Ramadan also draws the تراويح/تهجد label above its circle and the الليلة banner at the page top. */
  .marker-fill-standard { display: var(--standard-display, none); }
  .marker-fill-pagetheme { display: var(--pagetheme-display, none); }
  .marker-fill-ramadan, .marker-label, .night-label { display: var(--ramadan-display, none); }
  /* Larger than the page files draw them (44 and 48 px): sized here, not in compose_page.py, so the
     stored pages stay valid and nothing is downloaded again. The rak'ah label keeps its bottom edge
     just above its circle and grows upwards; spaceDivisionLabels() keeps its neighbours clear. */
  .marker-label { margin-top: ${MARKER_LABEL_OLD_H - MARKER_LABEL_H}px; }
  .marker-label img { height: ${MARKER_LABEL_H}px; }
  .night-label { top: 110px; }
  .night-label img { height: 64px; }
  /* Thematic colouring: the tinted layer under the text; --theme-display from its menu switch. */
  .text svg.theme-layer { display: var(--theme-display, block); }
  /* Dark pages (style.css sets these on .page-host in dark mode; unset, the page keeps its own colours):
     black paper, light text, deep shades of the thematic colours, labels inverted with their hue kept. */
  .page { background: var(--mushaf-paper, #fff); }
  .text svg:not(.theme-layer) [fill="#231f20"] { fill: var(--mushaf-ink, #231f20); }
  .text svg:not(.theme-layer) path:not([fill]) { fill: var(--mushaf-ink); }
  img { filter: var(--mushaf-img-filter, none); }
  .text svg.theme-layer { mix-blend-mode: var(--mushaf-tint-blend, multiply); }
  .text > svg:not(.theme-layer) { position: var(--mushaf-text-position, static); }   /* text above the tints */
  .theme-layer path[fill="#def2f2"] { fill: var(--tint-teal, #def2f2); }
  .theme-layer path[fill="#e5effb"] { fill: var(--tint-blue, #e5effb); }
  .theme-layer path[fill="#e7f1e5"] { fill: var(--tint-green, #e7f1e5); }
  .theme-layer path[fill="#f5ebf6"] { fill: var(--tint-purple, #f5ebf6); }
  .theme-layer path[fill="#f6ece1"] { fill: var(--tint-brown, #f6ece1); }
  .theme-layer path[fill="#fde9e9"] { fill: var(--tint-red, #fde9e9); }
  .title-box { background: var(--mushaf-title-bg, linear-gradient(180deg, #fffdf5 0%, #f7ecc8 100%)); }
  .ayahPolygon.selected { fill: #d4ae62; fill-opacity: .35; }
  .ayahPolygon.pressing { fill: #d4ae62; fill-opacity: .2; }
  /* The ayah being recited (recite.js). !important: the dark-page ink rule above also matches these paths. */
  .ayahPolygon.reciting { fill: #d4ae62 !important; fill-opacity: .4; }
  /* Zoomed in on a phone (fitPage): the frame would be cut off, so it is left out; the running
     header (surah, juz) and the page number are larger, and the header moves in a little from the
     screen edges. */
  :host(.fill) .frame { display: none; }
  :host(.fill) .page-header { top: 96px; }
  :host(.fill) .page-header img { height: 68px; }
  :host(.fill) .page-header.juz { left: 165px; }
  :host(.fill) .page-header.surah { right: 165px; }
  :host(.fill) .pagenum img { height: 56px; }
  :host(.fill) .night-label { top: 90px; }
  :host(.fill) .night-label img { height: 80px; }
  :host, svg { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
`;

// compose_page.py leaves LABEL_GAP between a juz/hizb label and a rak'ah label on the same line, at the
// rak'ah label's old size. Move the juz/hizb label aside by what the larger one takes up.
const LABEL_GAP = 10;
async function spaceDivisionLabels(root) {
  const read = async (el, h) => {
    const img = el.querySelector('img');
    await img.decode();
    const half = img.naturalWidth * h / img.naturalHeight / 2;
    return { el, half, h, x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
  };
  const all = (sel, h) => Promise.all([...root.querySelectorAll(sel)].map((el) => read(el, h)));
  const [marks, divisions] = await Promise.all([all('.marker-label', MARKER_LABEL_H), all('.division-label', 46)]);
  for (const d of divisions) {
    for (const m of marks) {
      const top = m.y + MARKER_LABEL_OLD_H - m.h;
      if (d.y >= top + m.h || d.y + d.h <= top) continue;
      const short = m.half + d.half + LABEL_GAP - Math.abs(d.x - m.x);
      if (short > 0) d.el.style.left = `${d.x + (d.x < m.x ? -short : short)}px`;
    }
  }
}

function loadPageContent(p) {
  if (loaded.has(p)) return Promise.resolve();
  if (pending.has(p)) return pending.get(p);
  failed.delete(p);

  const slot = $(`page-slot-${p}`);
  slot.innerHTML = `<div class="page-loading">${tx(`جارٍ تحميل صفحة ${ar(p)}…`, `Loading page ${p}…`)}</div>`;
  const job = fetch(`Pages/${String(p).padStart(3, '0')}.html`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then((html) => {
      if (!pending.has(p)) return;              // released while loading
      const host = document.createElement('div');
      host.className = 'page-host';
      const root = host.attachShadow({ mode: 'open' });
      // Drop the page's own fit-to-window script (the app does the scaling), and repair theme-tint
      // paths written as bare point lists without a moveto (pages 1-2), which browsers refuse to draw.
      html = html.replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<path d="\s*(\d[^"]*)"/g, '<path d="M $1 Z"');
      root.innerHTML = html + `<style>${PAGE_EXTRA_CSS}</style>`;
      slot.replaceChildren(host);
      loaded.set(p, { host, root });
      bindSvgInteractions(root, p);
      fitPage(p);
      spaceDivisionLabels(root).catch(() => { /* a label image failed: leave the labels where they are */ });
    })
    .catch(() => {
      failed.add(p);
      slot.innerHTML = navigator.onLine
        ? `<div class="page-loading">${tx(`تعذّر تحميل صفحة ${ar(p)}`, `Could not load page ${p}`)}</div>`
        : `<div class="page-loading">${tx(`صفحة ${ar(p)} غير محفوظة للقراءة دون اتصال`, `Page ${p} is not saved for offline reading`)}</div>`;
    })
    .finally(() => pending.delete(p));
  pending.set(p, job);
  return job;
}

function unloadPage(p) {
  loaded.delete(p);
  pending.delete(p);
  const slot = $(`page-slot-${p}`);
  if (slot) slot.replaceChildren();
}

// On a narrow screen (a phone held upright) the whole page, frame and all, leaves wide empty bands
// above and below it. There (pages narrower than FILL_MAX_W) the reader zooms in on the page's
// reading area (the running header, the text and the page number, as CONTENT_BOX below, in page
// pixels) and leaves the decorative frame out, so the words come out about a quarter larger.
// Tablets, landscape and two pages side by side keep the whole framed page.
const CONTENT_BOX = { x: 150, y: 132, w: PAGE_W - 300, h: PAGE_H - 132 };
const FILL_MAX_W = 600;         // CSS px: phones; the tablets are wider
const FILL_MIN_GAIN = 1.04;     // and only when the text grows by at least 4%

function fitPage(p) {
  const entry = loaded.get(p);
  if (!entry) return;
  const slot = $(`page-slot-${p}`);
  const w = slot.clientWidth, h = slot.clientHeight;
  if (!w || !h) return;
  const pad = 8;
  const whole = Math.min((w - pad * 2) / PAGE_W, (h - pad * 2) / PAGE_H);
  const zoom = Math.min(w / CONTENT_BOX.w, (h - pad * 2) / CONTENT_BOX.h);
  const fill = !spread && w < FILL_MAX_W && zoom >= whole * FILL_MIN_GAIN;
  entry.host.classList.toggle('fill', fill);
  if (fill) {
    const left = (w - CONTENT_BOX.w * zoom) / 2 - CONTENT_BOX.x * zoom;
    const top = (h - CONTENT_BOX.h * zoom) / 2 - CONTENT_BOX.y * zoom;
    entry.host.style.transform = `translate(${left}px, ${top}px) scale(${zoom})`;
    return;
  }
  const sw = PAGE_W * whole;
  let left = (w - sw) / 2;
  if (spread) left = p % 2 === 1 ? 0 : w - sw;   // odd page on the right: hug the spine
  entry.host.style.transform = `translate(${left}px, ${(h - PAGE_H * whole) / 2}px) scale(${whole})`;
}

let selected = null;            // { surah, ayah, page }

// An ayah's details open on a long press (about half a second), so a tap or a swipe to turn the page
// never opens them by mistake. Moving the finger or lifting it early cancels.
const LONG_PRESS_MS = 500;
function bindSvgInteractions(root, page) {
  let timer = null, glow = null, start = null, poly = null, fired = false;
  const cancel = () => {
    clearTimeout(timer); clearTimeout(glow); timer = glow = null;
    if (poly) poly.classList.remove('pressing');
    poly = null;
  };
  root.addEventListener('pointerdown', (e) => {
    cancel();
    fired = false;
    const target = e.target.closest && e.target.closest('.ayahPolygon');
    if (!target || (e.pointerType === 'mouse' && e.button !== 0)) return;
    poly = target;
    start = { x: e.clientX, y: e.clientY };
    glow = setTimeout(() => poly && poly.classList.add('pressing'), 150);
    timer = setTimeout(() => {
      fired = true;
      const p = poly;
      cancel();
      if (navigator.vibrate) { try { navigator.vibrate(15); } catch (err) { /* ignore */ } }
      selectAyah(+p.getAttribute('surah'), +p.getAttribute('ayah'), page);
    }, LONG_PRESS_MS);
  });
  root.addEventListener('pointermove', (e) => {
    if (poly && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => root.addEventListener(ev, cancel));
  // The click that ends a long press must not reach the reader, which would close the sheet again.
  root.addEventListener('click', (e) => { if (fired) { e.stopPropagation(); fired = false; } });
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  if (selected && selected.page === page) highlight(selected);
  if (window.Recite) Recite.onPage(root);
}

function highlight(sel) {
  for (const { root } of loaded.values()) {
    root.querySelectorAll('.ayahPolygon.selected').forEach((el) => el.classList.remove('selected'));
    if (sel) {
      root.querySelectorAll(`.ayahPolygon[surah="${sel.surah}"][ayah="${sel.ayah}"]`)
        .forEach((el) => el.classList.add('selected'));
    }
  }
}

function themeFor(surah, ayah) {
  const t = (window.QURAN_THEMES || []).find(([s, a, b]) => s === surah && ayah >= a && ayah <= b);
  return t ? t[3] : '';
}

function selectAyah(surah, ayah, page) {
  selected = { surah, ayah, page };
  highlight(selected);
  $('ayah-ref').textContent = `${surahName(surah)} · ${tx('الآية', 'Ayah')} ${num(ayah)}`;
  $('ayah-ref').title = `${surahTitle(surah)} – ${tx('الآية', 'Ayah')} ${num(ayah)}`;
  const text = window.QURAN_TEXT ? window.QURAN_TEXT[surah - 1][ayah - 1] : '';
  $('ayah-text').textContent = text ? `${text} ﴿${ayahDigits(ayah)}﴾` : '';
  $('ayah-theme').textContent = themeFor(surah, ayah);
  $('ayah-prev').disabled = surah === 1 && ayah === 1;
  $('ayah-next').disabled = surah === 114 && ayah === INDEX.surahs[113].verses;
  showTafsir();
  refreshAyahBookmark();
  $('ayah-sheet').classList.add('open');
  $('ayah-sheet').setAttribute('aria-hidden', 'false');
}

async function refreshAyahBookmark() {
  if (!selected) return;
  const bm = await getBookmark(`a:${selected.surah}:${selected.ayah}`);
  const b = $('ayah-bookmark');
  const label = bm ? tx('إزالة الحفظ', 'Remove bookmark') : tx('حفظ الآية', 'Bookmark ayah');
  b.classList.toggle('on', !!bm);
  b.setAttribute('aria-pressed', String(!!bm));
  b.setAttribute('aria-label', label);
  b.title = label;
}

// The page an ayah is on (the first, if it runs over two pages).
function ayahPage(surah, ayah) {
  const k = surah * 1000 + ayah;
  const i = INDEX.pages.findIndex((pg) => pg.first[0] * 1000 + pg.first[1] <= k && k <= pg.last[0] * 1000 + pg.last[1]);
  return i + 1;
}

// Previous / next ayah from the sheet; the Mushaf turns with it when the ayah is on another page.
function stepAyah(dir) {
  if (!selected) return;
  let { surah, ayah } = selected;
  ayah += dir;
  if (ayah < 1) { if (surah === 1) return; surah -= 1; ayah = INDEX.surahs[surah - 1].verses; }
  if (ayah > INDEX.surahs[surah - 1].verses) { if (surah === 114) return; surah += 1; ayah = 1; }
  const k = surah * 1000 + ayah, cur = INDEX.pages[selected.page - 1];
  const page = (cur.first[0] * 1000 + cur.first[1] <= k && k <= cur.last[0] * 1000 + cur.last[1]) ? selected.page : ayahPage(surah, ayah);
  if (!visiblePages().includes(page)) goToPage(page);
  selectAyah(surah, ayah, page);
}

function closeSheet() {
  selected = null;
  highlight(null);
  $('ayah-sheet').classList.remove('open');
  $('ayah-sheet').setAttribute('aria-hidden', 'true');
}

function setupSheet() {
  $('sheet-close').addEventListener('click', closeSheet);
  // A tap on the page closes the ayah sheet; with no sheet open, in full screen it shows or hides the bars.
  $('reader').addEventListener('click', () => { if (selected) closeSheet(); else if (fullOn) toggleBars(); });
  $('ayah-prev').addEventListener('click', () => stepAyah(-1));
  $('ayah-next').addEventListener('click', () => stepAyah(1));
  $('ayah-copy').addEventListener('click', async () => {
    if (!selected) return;
    const { surah, ayah } = selected;
    const text = `${window.QURAN_TEXT[surah - 1][ayah - 1]} ﴿${ayahDigits(ayah)}﴾\n[سورة ${surahNameAr(surah)}: ${ar(ayah)}]`;
    try { await navigator.clipboard.writeText(text); toast(tx('تم نسخ الآية', 'Ayah copied')); } catch (e) { toast(tx('تعذّر النسخ', 'Could not copy')); }
  });
  $('ayah-bookmark').addEventListener('click', async () => {
    if (!selected) return;
    const { surah, ayah, page } = selected;
    await toggleBookmark({ id: `a:${surah}:${ayah}`, page, surah, ayah, type: 'ayah' });
    refreshAyahBookmark();
  });
}

// ------------------------------------------------------------------
// 6. Drawer: surah index, juz grid, bookmarks
// ------------------------------------------------------------------
function openDrawer(tab) {
  if (tab) selectTab(tab);
  $('drawer').classList.add('open');
  $('drawer').setAttribute('aria-hidden', 'false');
  $('scrim').classList.add('show');
  markCurrent();
  refreshOfflineStatus();
  if (document.querySelector('.tab.active').dataset.tab === 'bookmarks') renderBookmarks();
}
function closeDrawer() {
  $('drawer').classList.remove('open');
  $('drawer').setAttribute('aria-hidden', 'true');
  $('scrim').classList.remove('show');
}
const drawerOpen = () => $('drawer').classList.contains('open');

function selectTab(name) {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${name}`));
  if (name === 'bookmarks') renderBookmarks();
  markCurrent();
}

function jump(p) {
  closeDrawer();
  goToPage(p);
}

function setupDrawer() {
  $('menu-btn').addEventListener('click', () => (drawerOpen() ? closeDrawer() : openDrawer()));
  $('scrim').addEventListener('click', closeDrawer);
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));

  $('goto-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = parseInt($('goto-input').value, 10);
    if (p >= 1 && p <= TOTAL_PAGES) { $('goto-input').value = ''; jump(p); } else toast(tx('أدخل رقمًا بين 1 و604', 'Enter a number from 1 to 604'));
  });

  // Surah list
  const list = $('surah-list');
  for (const s of INDEX.surahs) {
    const li = document.createElement('li');
    li.dataset.surah = s.id;
    li.dataset.search = `${s.id} ${s.name} ${s.tr}`.toLowerCase();
    li.innerHTML = EN
      ? `<span class="num">${s.id}</span>
      <span class="main"><div class="title">${s.tr}</div>
      <div class="sub">${s.type === 'meccan' ? 'Meccan' : 'Medinan'} · ${s.verses} ayahs · <span lang="ar">${s.name}</span></div></span>
      <span class="side">p. ${s.page}</span>`
      : `<span class="num">${ar(s.id)}</span>
      <span class="main"><div class="title">${s.name}</div>
      <div class="sub">${s.type === 'meccan' ? 'مكية' : 'مدنية'} · ${ar(s.verses)} آية · ${s.tr}</div></span>
      <span class="side">ص ${ar(s.page)}</span>`;
    li.addEventListener('click', () => jump(s.page));
    list.appendChild(li);
  }
  $('surah-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase().replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
    list.querySelectorAll('li').forEach((li) => { li.hidden = q && !li.dataset.search.includes(q); });
  });

  // Juz grid
  const grid = $('juz-grid');
  INDEX.juz.forEach((page, i) => {
    const b = document.createElement('button');
    b.dataset.juz = i + 1;
    b.innerHTML = EN ? `Juz ${i + 1}<small>p. ${page}</small>` : `الجزء ${ar(i + 1)}<small>ص ${ar(page)}</small>`;
    b.addEventListener('click', () => jump(page));
    grid.appendChild(b);
  });
}

function markCurrent() {
  const s = pageSurah(currentPage);
  document.querySelectorAll('#surah-list li').forEach((li) => li.classList.toggle('current', +li.dataset.surah === s));
  const j = INDEX.pages[currentPage - 1].juz;
  document.querySelectorAll('#juz-grid button').forEach((b) => b.classList.toggle('current', +b.dataset.juz === j));
  const cur = document.querySelector('#tab-surahs.active #surah-list li.current');
  if (cur && !$('surah-search').value) cur.scrollIntoView({ block: 'center' });
}

async function renderBookmarks() {
  const list = $('bookmark-list');
  const bookmarks = (await getBookmarks()).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  list.replaceChildren();
  for (const bm of bookmarks) {
    const li = document.createElement('li');
    const date = new Date(bm.timestamp).toLocaleDateString(EN ? 'en-GB' : 'ar-u-nu-latn');
    const title = bm.type === 'ayah'
      ? `${surahTitle(bm.surah)} – ${tx('الآية', 'Ayah')} ${num(bm.ayah)}`
      : `${tx('صفحة', 'Page')} ${num(bm.page)} – ${pageLabel(bm.page).surah}`;
    li.innerHTML = `<span class="num">${bm.type === 'ayah' ? '۝' : '▭'}</span>
      <span class="main"><div class="title"></div><div class="sub">${pageLabel(bm.page).juz} · ${date}</div></span>
      <button class="remove" aria-label="${tx('حذف', 'Delete')}">✕</button>`;
    li.querySelector('.title').textContent = title;
    li.addEventListener('click', () => {
      jump(bm.page);
      if (bm.type === 'ayah') loadPageContent(bm.page).then(() => selectAyah(bm.surah, bm.ayah, bm.page));
    });
    li.querySelector('.remove').addEventListener('click', async (e) => {
      e.stopPropagation();
      await deleteBookmark(bm.id);
      refreshBookmarkButton();
      renderBookmarks();
    });
    list.appendChild(li);
  }
}

async function refreshBookmarkButton() {
  const on = !!(await getBookmark(`p:${currentPage}`));
  $('bookmark-btn').classList.toggle('on', on);
  $('bookmark-btn').setAttribute('aria-pressed', on);
  $('bookmark-label').textContent = on ? tx('محفوظة', 'Saved') : tx('حفظ الصفحة', 'Bookmark');
}

// ------------------------------------------------------------------
// 7. Keyboard & feedback
// ------------------------------------------------------------------
function setupKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    switch (e.key) {
      case 'ArrowLeft': case 'PageDown': case ' ': swiper.slideNext(); break;      // RTL: next page is to the left
      case 'ArrowRight': case 'PageUp': swiper.slidePrev(); break;
      case 'Home': goToPage(1); break;
      case 'End': goToPage(TOTAL_PAGES); break;
      case 'm': case 'M': drawerOpen() ? closeDrawer() : openDrawer(); break;
      case 'b': case 'B': $('bookmark-btn').click(); break;
      case 'z': case 'Z': setFullScreen(!fullOn); break;
      case 'Escape': if (drawerOpen()) closeDrawer(); else if (selected) closeSheet(); else if (fullOn) setFullScreen(false); break;
      default: return;
    }
    e.preventDefault();
  });
}

// ------------------------------------------------------------------
// 8. Install & offline reading (service worker in sw.js)
// ------------------------------------------------------------------
const PAGES_CACHE = 'quran-pages-v2';   // must match sw.js (and APPS in ../launcher.js)
const DOWNLOAD_PARALLEL = 6;
const pageUrl = (p) => new URL(`Pages/${String(p).padStart(3, '0')}.html`, location.href).href;
let offlineReady = false;
let downloading = false;
let installPrompt = null;

async function setupOffline() {
  // Needs HTTPS (or localhost) and a browser with service workers.
  if (!('serviceWorker' in navigator) || !window.caches) return;
  try { await navigator.serviceWorker.register('sw.js'); } catch (e) { return; }
  offlineReady = true;
  // Before the reader moved to quran/, pages were stored under another cache name: free that space.
  caches.delete('quran-pages').catch(() => {});

  // Pages regenerated since they were stored: drop the stale copies.
  try {
    const seen = localStorage.getItem('quran.pagesVersion');
    if (seen && seen !== INDEX.pagesVersion) await caches.delete(PAGES_CACHE);
    localStorage.setItem('quran.pagesVersion', INDEX.pagesVersion);
  } catch (e) { /* no localStorage: keep what is stored */ }

  $('offline-box').hidden = false;
  $('offline-download').addEventListener('click', () => (downloading ? (downloading = false) : downloadAll()));
  $('offline-remove').addEventListener('click', removeOffline);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    $('install-btn').hidden = false;
  });
  window.addEventListener('appinstalled', () => { $('install-btn').hidden = true; toast(tx('تم تثبيت التطبيق', 'App installed')); });
  $('install-btn').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $('install-btn').hidden = true;
  });
  await refreshOfflineStatus();
  if (KIOSK) autoDownload();
}

// Kiosk tablets save the whole Mushaf by themselves, and try again when the connection returns.
let retryTimer = null;
async function autoDownload() {
  clearTimeout(retryTimer);
  if (downloading) return;
  if ((await cachedPages()).size >= TOTAL_PAGES) return;
  if (navigator.onLine) await downloadAll(true);
  if ((await cachedPages()).size < TOTAL_PAGES) retryTimer = setTimeout(autoDownload, 5 * 60000);
}
window.addEventListener('online', () => { if (KIOSK && offlineReady) autoDownload(); });

async function cachedPages() {
  const cache = await caches.open(PAGES_CACHE);
  const have = new Set();
  for (const req of await cache.keys()) {
    const m = new URL(req.url).pathname.match(/\/Pages\/(\d{3})\.html$/);
    if (m) have.add(+m[1]);
  }
  return have;
}

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function refreshOfflineStatus() {
  if (!offlineReady || downloading) return;
  const n = (await cachedPages()).size;
  let msg = n === TOTAL_PAGES
    ? tx('المصحف كامل محفوظ على هذا الجهاز', 'The whole Mushaf is saved on this device')
    : tx(`محفوظ ${ar(n)} من ${ar(TOTAL_PAGES)} صفحة`, `${n} of ${TOTAL_PAGES} pages saved`);
  if (navigator.storage && navigator.storage.estimate) {
    const { usage } = await navigator.storage.estimate();
    if (usage) msg += ` · ${num(Math.round(usage / 1048576))} ${tx('م.ب', 'MB')}`;
  }
  if (isIOS() && !isStandalone()) msg += tx(' · للتثبيت: زر المشاركة ← «إضافة إلى الشاشة الرئيسية»', ' · To install: Share → «Add to Home Screen»');
  $('offline-status').textContent = msg;
  $('offline-progress').value = n;
  $('offline-download').textContent = n === TOTAL_PAGES ? tx('تم التنزيل', 'Downloaded') : tx('تنزيل المصحف كاملًا', 'Download the whole Mushaf');
  $('offline-download').disabled = n === TOTAL_PAGES;
  $('offline-remove').disabled = n === 0;
}

async function downloadAll(quiet = false) {
  if (!navigator.onLine) return quiet ? undefined : toast(tx('لا يوجد اتصال بالإنترنت', 'No internet connection'));
  // Ask the browser not to evict the stored Mushaf when space runs low.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const cache = await caches.open(PAGES_CACHE);
  const have = await cachedPages();
  const todo = [];
  for (let p = 1; p <= TOTAL_PAGES; p++) if (!have.has(p)) todo.push(p);
  let done = have.size, failed = 0;

  downloading = true;
  $('offline-download').textContent = tx('إيقاف', 'Stop');
  $('offline-remove').disabled = true;
  const show = () => {
    $('offline-progress').value = done;
    $('offline-status').textContent = tx(`جارٍ التنزيل… ${ar(done)} من ${ar(TOTAL_PAGES)}`, `Downloading… ${done} of ${TOTAL_PAGES}`);
  };
  show();

  const worker = async () => {
    while (downloading && todo.length) {
      const p = todo.shift();
      try { await cache.add(pageUrl(p)); done++; } catch (e) { failed++; }
      show();
      if (failed > 10) downloading = false;     // connection lost: stop rather than hammer on
    }
  };
  await Promise.all(Array.from({ length: DOWNLOAD_PARALLEL }, worker));

  const stopped = !downloading;
  downloading = false;
  if (quiet) { if (!failed && done >= TOTAL_PAGES) toast(tx('المصحف محفوظ للقراءة دون اتصال', 'The Mushaf is saved for offline reading')); }
  else if (failed) toast(tx(`تعذّر تنزيل ${ar(failed)} صفحة، حاول مرة أخرى`, `${failed} pages could not be downloaded, please try again`));
  else if (stopped && done < TOTAL_PAGES) toast(tx('تم إيقاف التنزيل', 'Download stopped'));
  else toast(tx('المصحف محفوظ للقراءة دون اتصال', 'The Mushaf is saved for offline reading'));
  refreshOfflineStatus();
}

async function removeOffline() {
  if (KIOSK) return;            // the button is hidden in kiosk mode; never delete the tablet's copy
  if (!confirm(tx('حذف الصفحات المحفوظة من هذا الجهاز؟ ستبقى المحفوظات والعلامات كما هي.',
    'Delete the saved pages from this device? Your bookmarks stay as they are.'))) return;
  await caches.delete(PAGES_CACHE);
  toast(tx('تم حذف النسخة المحفوظة', 'Saved copy deleted'));
  refreshOfflineStatus();
}

let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

// ------------------------------------------------------------------
// 9. Tafsir and translations (loaded per ayah, or saved whole for offline reading)
// ------------------------------------------------------------------
// tafsir/catalog.json lists the works (built and cross-checked by tools/build_tafsir.py).
// Reading: a long press on an ayah opens the sheet, and only the chosen works' text for that Mushaf
// page is fetched (tafsir/<id>/NNN.json, a few KB). Pages already read are kept in the
// "quran-tafsir-pages" cache, so they open instantly and offline next time.
// Offline: from the Tafsir tab a whole work can be saved on the device; the download is checked
// against the catalog's SHA-256, kept in the "quran-tafsir" cache, and can be removed again there.
const TAFSIR_CACHE = 'quran-tafsir';
const TAFSIR_PAGES_CACHE = 'quran-tafsir-pages';   // must match sw.js
let tafsirCatalog = [];
const tafsirData = new Map();        // id -> 114 arrays of ayah texts
const tafsirPages = new Map();       // "id:page" -> { "surah:ayah": text }
const tafsirBusy = new Set();         // ids downloading now
let tafsirSaved = new Set();          // ids stored on the device

const tafsirUrl = (w) => new URL(`${w.file}?v=${w.v}`, location.href).href;
const tafsirPageUrl = (w, p) => new URL(`${w.pages}/${String(p).padStart(3, '0')}.json?v=${w.v}`, location.href).href;

async function setupTafsir() {
  try {
    tafsirCatalog = await (await fetch('tafsir/catalog.json')).json();
  } catch (e) { tafsirCatalog = []; }
  await refreshTafsirSaved();
  renderTafsirList();
  if (KIOSK) autoSaveTafsir();
}

// Kiosk tablets save every work in the catalogue (about 8 MB together), so tafsir works offline like
// the Mushaf (Suhail's choice, Dec 15 2026). One at a time, quietly; a new or updated work in the
// catalogue is fetched the same way, and a failed one is tried again later or when back online.
let tafsirRetry = null;
async function autoSaveTafsir() {
  clearTimeout(tafsirRetry);
  for (const w of tafsirCatalog) {
    if (tafsirSaved.has(w.id) || tafsirBusy.has(w.id) || !navigator.onLine) continue;
    await downloadTafsir(w.id, true);
  }
  if (tafsirCatalog.some((w) => !tafsirSaved.has(w.id))) tafsirRetry = setTimeout(autoSaveTafsir, 5 * 60000);
}
window.addEventListener('online', () => { if (KIOSK && tafsirCatalog.length) autoSaveTafsir(); });

async function refreshTafsirSaved() {
  tafsirSaved = new Set();
  if (!window.caches) return;
  try {
    const keys = (await (await caches.open(TAFSIR_CACHE)).keys()).map((r) => r.url);
    for (const w of tafsirCatalog) if (keys.includes(tafsirUrl(w))) tafsirSaved.add(w.id);
  } catch (e) { /* ignore */ }
}

async function sha256Hex(buf) {
  if (!(window.crypto && crypto.subtle)) return null;
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function downloadTafsir(id, quiet = false) {
  const w = tafsirCatalog.find((x) => x.id === id);
  if (!w || tafsirBusy.has(id)) return;
  tafsirBusy.add(id);
  renderTafsirList();
  if (!quiet) showTafsir();
  try {
    const res = await fetch(tafsirUrl(w), { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const buf = await res.arrayBuffer();
    const hash = await sha256Hex(buf);
    if (hash && hash !== w.sha256) throw new Error('checksum');
    const cache = await caches.open(TAFSIR_CACHE);
    // Older versions of this work are dropped when a new one is saved.
    for (const r of await cache.keys()) if (r.url.split('?')[0] === tafsirUrl(w).split('?')[0]) await cache.delete(r);
    await cache.put(tafsirUrl(w), new Response(buf, { headers: { 'Content-Type': 'application/json' } }));
    tafsirSaved.add(id);
    if (!quiet) {             // the kiosk's background save changes no choice and shows no message
      store('quran.tafsir', id);
      toast(tx('تم تنزيل التفسير وحفظه على الجهاز', 'Downloaded and saved on this device'));
    }
  } catch (e) {
    if (!quiet) toast(e.message === 'checksum'
      ? tx('تعذّر التحقق من الملف، لم يُحفظ. حاول مرة أخرى.', 'The file could not be verified and was not saved. Please try again.')
      : tx('تعذّر التنزيل. تحقق من الاتصال وحاول مرة أخرى.', 'Download failed. Check the connection and try again.'));
  }
  tafsirBusy.delete(id);
  renderTafsirList();
  if (!quiet) showTafsir();
}

async function removeTafsir(id) {
  const w = tafsirCatalog.find((x) => x.id === id);
  if (!w) return;
  try {
    const cache = await caches.open(TAFSIR_CACHE);
    for (const r of await cache.keys()) if (r.url.split('?')[0] === tafsirUrl(w).split('?')[0]) await cache.delete(r);
  } catch (e) { /* ignore */ }
  tafsirSaved.delete(id);
  tafsirData.delete(id);
  renderTafsirList(); showTafsir();
}

async function loadTafsir(id) {
  if (tafsirData.has(id)) return tafsirData.get(id);
  const w = tafsirCatalog.find((x) => x.id === id);
  const hit = w && window.caches ? await caches.match(tafsirUrl(w), { cacheName: TAFSIR_CACHE }) : null;
  if (!hit) return null;
  const data = (await hit.json()).s;
  tafsirData.set(id, data);
  return data;
}

// One Mushaf page of a work: from the saved whole work, the page cache, or the network.
async function tafsirText(w, surah, ayah, page) {
  if (tafsirSaved.has(w.id)) {
    const data = await loadTafsir(w.id);
    if (data) return data[surah - 1][ayah - 1];
  }
  const key = `${w.id}:${page}`;
  if (!tafsirPages.has(key)) {
    const url = tafsirPageUrl(w, page);
    let res = window.caches ? await caches.match(url, { cacheName: TAFSIR_PAGES_CACHE }) : null;
    if (!res) {
      res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      if (window.caches) {
        try {
          const cache = await caches.open(TAFSIR_PAGES_CACHE);
          // An older version of this page is dropped when the work is updated.
          const base = url.split('?')[0];
          for (const r of await cache.keys()) if (r.url.split('?')[0] === base) await cache.delete(r);
          await cache.put(url, res.clone());
        } catch (e) { /* storage full: still show it */ }
      }
    }
    const map = {};
    for (const [s2, a2, t] of (await res.json()).t) map[`${s2}:${a2}`] = t;
    tafsirPages.set(key, map);
  }
  const t = tafsirPages.get(key)[`${surah}:${ayah}`];
  return t === undefined ? null : t;
}

function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

const sizeMB = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

function renderTafsirList() {
  const list = $('tafsir-list');
  if (!list) return;
  list.replaceChildren();
  for (const w of tafsirCatalog) {
    const li = document.createElement('li');
    const saved = tafsirSaved.has(w.id), busy = tafsirBusy.has(w.id);
    // Only the work's name: its publisher, source and licence are on the Credits and sources page
    // (../credits/), the one place in the app for credits and references (Suhail, Dec 18 2026).
    li.innerHTML = '<div class="t-name"></div><div class="t-actions"><button type="button"></button><span class="t-status"></span></div>';
    li.querySelector('.t-name').textContent = w.name[EN ? 'en' : 'ar'];
    const b = li.querySelector('button');
    b.textContent = busy ? tx('جارٍ التنزيل…', 'Downloading…') : saved ? tx('حذف من الجهاز', 'Remove from device') : `${tx('حفظ للقراءة دون اتصال', 'Save for offline reading')} (${sizeMB(w.bytes)})`;
    b.disabled = busy;
    if (saved) b.classList.add('ghost');
    if (saved && KIOSK) b.hidden = true;   // kiosk tablets keep every work; nothing to remove
    b.addEventListener('click', () => (saved ? removeTafsir(w.id) : downloadTafsir(w.id)));
    li.querySelector('.t-status').textContent = saved ? `✓ ${tx('محفوظ على الجهاز', 'Saved on this device')}` : tx('يُقرأ بالاتصال', 'Reads online');
    list.appendChild(li);
  }
}

// The ayah sheet's tafsir. Chips show the works the user chose ("Choose"; all by default). One chip is
// active at a time; with "Compare" on, chips toggle and every chosen work is shown side by side (stacked
// on narrow screens). Choices are remembered on the device: quran.tafsir (single), quran.tafsir.compare
// (list), quran.tafsir.shown (list), quran.tafsir.mode ('one' or 'compare').
const readList = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : null; } catch (e) { return null; } };
const workName = (w) => w.name[EN ? 'en' : 'ar'].replace(/\s*\(.*\)$/, '');
const workShort = (w) => (w.short ? w.short[EN ? 'en' : 'ar'] : workName(w));

function shownWorks() {
  const ids = readList('quran.tafsir.shown');
  const list = ids ? tafsirCatalog.filter((w) => ids.includes(w.id)) : tafsirCatalog;
  return list.length ? list : tafsirCatalog;
}
function singleWork(shown) {
  let id = localStorage.getItem('quran.tafsir');
  if (!shown.some((w) => w.id === id)) id = (shown.find((w) => w.lang === (EN ? 'en' : 'ar')) || shown[0]).id;
  return id;
}
function compareWorks(shown) {
  const ids = (readList('quran.tafsir.compare') || []).filter((id) => shown.some((w) => w.id === id));
  if (ids.length) return ids;
  const first = singleWork(shown);
  const second = shown.find((w) => w.id !== first && w.lang === 'ar') || shown.find((w) => w.id !== first);
  return second ? [first, second.id] : [first];
}
const compareOn = () => localStorage.getItem('quran.tafsir.mode') === 'compare';

function setupTafsirSheet() {
  $('tafsir-compare').addEventListener('click', () => {
    store('quran.tafsir.mode', compareOn() ? 'one' : 'compare');
    showTafsir();
  });
  $('tafsir-choose').addEventListener('click', () => {
    const picker = $('tafsir-picker');
    picker.hidden = !picker.hidden;
    $('tafsir-choose').setAttribute('aria-expanded', String(!picker.hidden));
    if (!picker.hidden) { renderTafsirPicker(); picker.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  });
}

function renderTafsirPicker() {
  const picker = $('tafsir-picker');
  picker.replaceChildren();
  const p = document.createElement('p');
  p.className = 'muted';
  p.textContent = tx('اختر التفاسير التي تظهر أزرارها هنا:', 'Choose which works have a button here:');
  picker.appendChild(p);
  const shown = new Set(shownWorks().map((w) => w.id));
  for (const w of tafsirCatalog) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = shown.has(w.id);
    box.addEventListener('change', () => {
      if (box.checked) shown.add(w.id); else shown.delete(w.id);
      if (!shown.size) { shown.add(w.id); box.checked = true; return; }   // keep at least one
      store('quran.tafsir.shown', JSON.stringify(tafsirCatalog.filter((x) => shown.has(x.id)).map((x) => x.id)));
      showTafsir();
    });
    const name = document.createElement('span');
    name.innerHTML = '<b></b>';   // publisher and source: Credits and sources page only
    name.querySelector('b').textContent = workName(w);
    label.append(box, name);
    picker.appendChild(label);
  }
  const done = document.createElement('button');
  done.type = 'button';
  done.textContent = tx('تم', 'Done');
  done.addEventListener('click', () => { picker.hidden = true; $('tafsir-choose').setAttribute('aria-expanded', 'false'); });
  picker.appendChild(done);
}

async function showTafsir() {
  const box = $('ayah-tafsir');
  if (!box || !selected) return;
  const chips = $('tafsir-chips'), body = $('tafsir-body');
  chips.replaceChildren();
  if (!tafsirCatalog.length) { body.replaceChildren(); box.hidden = true; return; }
  box.hidden = false;
  const shown = shownWorks();
  const compare = compareOn() && shown.length > 1;
  const active = compare ? compareWorks(shown) : [singleWork(shown)];
  $('tafsir-compare').setAttribute('aria-pressed', String(compare));
  $('tafsir-compare').hidden = shown.length < 2;
  $('ayah-sheet').classList.toggle('comparing', compare && active.length > 1);
  for (const w of shown) {
    const c = document.createElement('button');
    c.type = 'button';
    c.setAttribute(compare ? 'aria-pressed' : 'aria-selected', String(active.includes(w.id)));
    if (!compare) c.setAttribute('role', 'tab');
    c.textContent = workShort(w);
    c.title = workName(w);
    c.addEventListener('click', () => {
      if (compare) {
        let ids = compareWorks(shown);
        ids = ids.includes(w.id) ? ids.filter((x) => x !== w.id) : [...ids, w.id];
        if (!ids.length) return;
        store('quran.tafsir.compare', JSON.stringify(ids));
      } else {
        store('quran.tafsir', w.id);
      }
      showTafsir();
    });
    chips.appendChild(c);
  }

  // One column per active work; filled as each arrives.
  const { surah, ayah, page } = selected;
  const works = active.map((id) => tafsirCatalog.find((w) => w.id === id)).filter(Boolean);
  const cols = works.map((w) => {
    const col = document.createElement('article');
    col.className = 'tafsir-col';
    col.lang = w.lang;
    col.dir = w.lang === 'ar' ? 'rtl' : 'ltr';
    if (compare) {
      const h = document.createElement('h4');
      h.textContent = workName(w);
      col.appendChild(h);
    }
    const t = document.createElement('div');
    t.className = 'tafsir-text loading';
    t.textContent = tx('جارٍ التحميل…', 'Loading…');
    // No source line under the text: every work's source and licence are on the Credits and sources page.
    col.append(t);
    return col;
  });
  body.replaceChildren(...cols);
  body.classList.toggle('compare', works.length > 1);
  await Promise.all(works.map(async (w, i) => {
    const t = cols[i].querySelector('.tafsir-text');
    let text;
    try {
      text = await tafsirText(w, surah, ayah, page);
    } catch (e) {
      text = undefined;
    }
    if (!selected || selected.surah !== surah || selected.ayah !== ayah) return;   // another ayah meanwhile
    t.classList.remove('loading');
    if (text === undefined) {
      t.classList.add('muted');
      t.textContent = navigator.onLine === false
        ? tx('يحتاج هذا التفسير إلى اتصال بالإنترنت. لقراءته دون اتصال احفظه من تبويب «التفسير» في الفهرس.',
          'This tafsir needs an internet connection. To read it offline, save it from the Tafsir tab in the index.')
        : tx('تعذّر تحميل التفسير. حاول مرة أخرى.', 'The tafsir could not be loaded. Please try again.');
    } else if (!text) {
      t.classList.add('muted');
      t.textContent = w.kind === 'words'
        ? tx('لا كلمات غريبة مشروحة في هذه الآية.', 'No difficult words are explained for this ayah.')
        : tx('شُرحت هذه الآية مع ما قبلها.', 'This ayah is explained together with the one before it.');
    } else {
      t.textContent = text;
    }
  }));
}

// ------------------------------------------------------------------
// 10. Full-screen reading
// ------------------------------------------------------------------
// The "Full screen" button hides the header and the page strip so the Mushaf page fills the screen.
// A single tap on the page shows them again over the page, and they hide by themselves after
// BARS_HIDE_MS (not while the index, search or an ayah sheet is open, or while a finger is on them).
// Swiping, long-pressing an ayah, search and tafsir work as usual. The choice is remembered on the
// device (quran.fullscreen), so the reader opens in full screen next time too.
// Where the browser allows it, the browser's own full screen (Fullscreen API) is used as well, so
// its address bar and the system bars go too. In Fully Kiosk the app already fills the screen, so
// hiding the app's own bars is what matters there.
const BARS_HIDE_MS = 4000;
let fullOn = false;
let barsTimer = null;
let browserFull = false;        // we asked the browser for full screen and it agreed

function fullScreenElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }

function requestBrowserFull() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || fullScreenElement()) return;
  try {
    const r = req.call(el, { navigationUI: 'hide' });
    if (r && r.then) r.then(() => { browserFull = true; }, () => { /* not allowed here: the app bars still hide */ });
    else browserFull = true;
  } catch (e) { /* ignore */ }
}

function exitBrowserFull() {
  if (!browserFull) return;
  browserFull = false;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (exit && fullScreenElement()) { try { const r = exit.call(document); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
}

function setFullScreen(on, fromUser = true) {
  fullOn = on;
  document.body.classList.toggle('full', on);
  document.body.classList.remove('bars');
  clearTimeout(barsTimer);
  const btn = $('full-btn');
  btn.setAttribute('aria-pressed', String(on));
  $('full-label').textContent = on ? tx('إنهاء ملء الشاشة', 'Exit full screen') : tx('ملء الشاشة', 'Full screen');
  btn.title = on ? tx('إنهاء ملء الشاشة (Z)', 'Exit full screen (Z)') : tx('ملء الشاشة (Z)', 'Full screen (Z)');
  store('quran.fullscreen', on ? '1' : '0');
  if (on) {
    if (fromUser) requestBrowserFull();   // browsers only allow this straight after a tap or key
    toast(tx('المس الصفحة لإظهار الأزرار', 'Tap the page to show the buttons'));
  } else {
    exitBrowserFull();
  }
}

const panelOpen = () => drawerOpen() || $('search-panel').classList.contains('open') || !!selected ||
  !!(window.Help && Help.isOpen());

function hideBarsLater() {
  clearTimeout(barsTimer);
  barsTimer = setTimeout(() => {
    if (!fullOn) return;
    if (panelOpen()) return hideBarsLater();
    document.body.classList.remove('bars');
  }, BARS_HIDE_MS);
}

function showBars() {
  if (!fullOn) return;
  document.body.classList.add('bars');
  hideBarsLater();
}

function toggleBars() {
  if (document.body.classList.contains('bars')) { clearTimeout(barsTimer); document.body.classList.remove('bars'); } else showBars();
}

function setupFullScreen() {
  $('full-btn').addEventListener('click', () => setFullScreen(!fullOn));
  // Using the bars keeps them up a little longer.
  document.querySelectorAll('.app-bar, .nav-strip').forEach((bar) =>
    bar.addEventListener('pointerdown', () => { if (fullOn) showBars(); }));
  // Leaving the browser's full screen (Esc, Back) also leaves full-screen reading.
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
    if (!fullScreenElement() && browserFull) { browserFull = false; if (fullOn) setFullScreen(false); }
  }));
  // Reopen the way the reader was left. The browser's own full screen needs a tap first, so only
  // the app bars are hidden here (Fully Kiosk already fills the screen).
  if (setting('quran.fullscreen') === '1') setFullScreen(true, false);
}

// ------------------------------------------------------------------
// 11. The Back gesture
// ------------------------------------------------------------------
// On tablets with gesture navigation, a swipe that starts at a side edge of the screen is Android's Back, and a
// kiosk browser can be set to go back on any sideways swipe. Either one drops the reader onto the start screen.
// The reader therefore keeps a spare history entry on top of its own. Back lands on the reader's own
// entry (nothing reloads) and is answered here: it closes whatever is open, or turns the page the way
// the finger was going. The Home button is the way out; off the kiosk, a Back that follows no touch on
// the page (a Back button) still goes to the menu.
// A browser may skip the spare entry and leave anyway: pagehide leaves a note in sessionStorage
// ('quran.backAway') and ../launcher.js then reopens the reader at the same page.
const BACK_TOUCH_MS = 1500;     // a Back this soon after a touch on the page came from a swipe
const BACK_EDGE = 60;           // CSS px from a side edge where Android's Back gesture can start
let lastTouch = null;           // { x, at, slide }: where the last touch on the page began

const goHome = () => Nav.home();
const justTouched = () => !!lastTouch && Date.now() - lastTouch.at < BACK_TOUCH_MS;

function closeTopPanel() {
  if (window.Help && Help.isOpen()) Help.close();
  else if (!$('chooser').hidden) $('ch-cancel').click();
  else if ($('search-panel').classList.contains('open')) $('search-close').click();
  else if (drawerOpen()) closeDrawer();
  else if (selected) closeSheet();
  else return false;
  return true;
}

function setupBackGuard() {
  if (!FROM_LAUNCHER) return;
  const here = () => `#page=${currentPage}`;
  // d: the depth that nav.js counts, one more for the spare entry
  const arm = () => {
    const d = Nav.depth();
    history.pushState(d === null ? { reader: 'spare' } : { reader: 'spare', d: d + 1 }, '', here());
    Nav.mark();
  };
  if (!(history.state && history.state.reader === 'spare')) {
    history.replaceState({ ...history.state, reader: 'own' }, '', here());
    arm();
  }
  $('reader').addEventListener('touchstart', (e) => {
    lastTouch = { x: e.touches[0].clientX, at: Date.now(), slide: swiper.activeIndex };
  }, { passive: true, capture: true });

  window.addEventListener('popstate', (e) => {
    if (!(e.state && e.state.reader === 'own')) return;
    const touch = justTouched() ? lastTouch : null;
    arm();                      // also puts the current page back in the address
    if (closeTopPanel()) return;
    if (!touch) {
      if (KIOSK) toast(tx('للخروج اضغط «الرئيسية»', 'To leave, tap Home')); else goHome();
      return;
    }
    lastTouch = null;
    if (swiper.activeIndex !== touch.slide) return;      // the swipe had already turned the page
    if (touch.x <= BACK_EDGE) swiper.slideNext();        // from the left edge: next page, as any swipe to the right
    else if (touch.x >= window.innerWidth - BACK_EDGE) swiper.slidePrev();
  });

  // While the reader is open it stamps 'quran.openAt' at every touch and removes it on leaving. A stamp still there
  // when the start screen loads means the page crashed and the kiosk browser went back to its Start URL.
  const stamp = () => { try { localStorage.setItem('quran.openAt', String(Date.now())); } catch (e) { /* ignore */ } };
  stamp();
  document.addEventListener('pointerdown', stamp, { passive: true, capture: true });
  window.addEventListener('pageshow', stamp);

  window.addEventListener('pagehide', () => {
    try { localStorage.removeItem('quran.openAt'); } catch (e) { /* ignore */ }
    if (Nav.leaving) return;    // Home, or idle
    try { if (KIOSK || justTouched()) sessionStorage.setItem('quran.backAway', '1'); } catch (e) { /* ignore */ }
  });
}
