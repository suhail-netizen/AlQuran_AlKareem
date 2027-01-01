// ------------------------------------------------------------------
// Moving between screens, the same way in every app (Suhail, 29 Dec 2026):
//   Home         always opens the apps menu.
//   Back         (Android's Back, or a Back button) goes one step up: to the screen this one was opened from.
//   Start screen (the welcome screen) only when the app opens afresh or the tablet restarts (Suhail, 31 Dec 2026).
//                After idle time or sleep the lock screen shows instead, and opens on the same page (lock.js).
//
// Every history entry carries its depth in history.state.d: 0 is the start screen's own entry (welcome and menu),
// 1 a screen opened from it, and so on. Home then goes back down to entry 0 instead of adding a new one, so Back on
// the menu never reopens the app just left. Pages opened by their own address have no depth: Home loads the menu.
// Any code that calls history.replaceState must pass history.state on, or the depth is lost.
// Load this in <head>, before the page's own scripts.
// ------------------------------------------------------------------
(function () {
  const ROOT = new URL('./', document.currentScript.src).href;
  const ss = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } },
    del: (k) => { try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  let fallback = null;
  // The clock inside the screen lock (lock.js) is a frame, not a screen: it keeps out of the history.
  const IN_LOCK = new URLSearchParams(location.search).has('inlock');

  function depth() {
    const s = history.state;
    return s && Number.isInteger(s.d) ? s.d : null;
  }
  // Notes the depth of the screen now showing, for the next page to count from.
  function mark() {
    if (IN_LOCK) return;
    const d = depth();
    if (d === null) ss.del('nav.d'); else ss.set('nav.d', String(d));
  }
  // Goes back n entries; if the browser does not move, opens url in place of this page.
  function go(n, url) {
    clearTimeout(fallback);
    if (!n) { location.replace(url); return; }
    fallback = setTimeout(() => location.replace(url), 1500);
    history.go(-n);
  }
  // Down to the start screen's entry, asking it to show the menu.
  function toMenu() {
    if (window.ScreenLock && ScreenLock.isOn()) return;   // locked: the screen underneath stays where it is (lock.js)
    api.leaving = true;                // tells the reader this is no stray Back (viewer/app.js, pagehide)
    ss.del('quran.backAway');
    // Cleared here too: a start screen kept in memory can show before the reader's own pagehide has run, and would
    // take this for a crash and reopen the reader.
    try { localStorage.removeItem('quran.openAt'); } catch (e) { /* ignore */ }
    ss.set('nav.show', 'menu');
    go(depth(), ROOT + '#menu');
  }

  const api = {
    leaving: false,
    reloading: false,                  // the page is about to load afresh: leave 'nav.show' for it
    depth,
    mark,
    home: toMenu,
    // One step up; url is where that is, for a page that was opened by its own address.
    back: (url) => go(depth() ? 1 : 0, url),
    // The start screen: which screen it was asked to show, once.
    take: () => { const v = ss.get('nav.show'); ss.del('nav.show'); return v; },
    // The start screen only: the place to return to, once, when the kiosk browser has loaded its Start URL again while
    // the app was open (it can do so on wake or when the network returns): { url } or { screen }. Null when the app
    // was opened afresh: sessionStorage is empty then.
    resume() {
      const at = place();
      if (!at || !again()) return null;
      const last = Number(ss.get('nav.resumed')) || 0;
      ss.set('nav.resumed', String(Date.now()));
      if (at.url && Date.now() - last < 15000) return { screen: 'menu' };      // that page may be the trouble
      if (at.url) ss.set('nav.scroll', '1');
      return at;
    },
    setPlace: (at) => ss.set('nav.place', JSON.stringify(at)),
    forget: () => ss.del('nav.place'),
    // A panel that Android's Back should close before leaving the page (where the browser can tell us).
    // Call done() when it is closed in any other way.
    layer(close) {
      let open = true, w = null;
      try { w = window.CloseWatcher ? new CloseWatcher() : null; } catch (e) { /* not offered */ }
      if (w) w.onclose = () => { if (open) { open = false; close(); } };
      return { done() { if (open) { open = false; if (w) w.destroy(); } } };
    },
  };
  window.Nav = api;

  // ---- The place left, for resume() ----
  const IS_START = location.href.split(/[?#]/)[0].replace(/index\.html$/, '') === ROOT;
  const IS_CLOCK = location.pathname.startsWith(new URL('clock/', ROOT).pathname);
  function place() { try { return JSON.parse(ss.get('nav.place')); } catch (e) { return null; } }
  function again() {
    if (location.hash || ss.get('nav.show') !== null) return false;
    const n = performance.getEntriesByType('navigation')[0], type = n ? n.type : 'navigate';
    if (type === 'back_forward') return false;
    if (type === 'reload' || ss.get('app.locked') === '1') return true;
    let kiosk = false;
    try { kiosk = localStorage.getItem('app.kiosk') === '1'; } catch (e) { /* ignore */ }
    return kiosk && !document.referrer.startsWith(location.origin);
  }
  // The parts of the apps' pages that scroll; each app keeps the rest of its place itself (page, book, note, tab).
  const scrollers = () => [...document.querySelectorAll('.content, .sheet-scroll')];
  if (!IS_START && !IS_CLOCK && !IN_LOCK) {
    const url = location.pathname + location.search;
    // Where each one stands: its topmost visible part (id) and how far that is from the top, or else the distance scrolled.
    const markOf = (el) => {
      if (!el.scrollTop) return null;
      const top = el.getBoundingClientRect().top;
      const part = [...el.querySelectorAll('[id]')].filter((x) => x.offsetHeight && x.getBoundingClientRect().top <= top + 1 && x.getBoundingClientRect().bottom > top + 1).pop();
      return part ? { id: part.id, off: Math.round(part.getBoundingClientRect().top - top) } : { y: Math.round(el.scrollTop) };
    };
    const goTo = (el, m) => {
      const part = m.id && document.getElementById(m.id);
      if (m.id && !part) return;
      const by = part ? part.getBoundingClientRect().top - el.getBoundingClientRect().top - m.off : m.y - el.scrollTop;
      if (Math.abs(by) >= 1) el.scrollBy({ top: by, behavior: 'instant' });
    };
    const keep = () => api.setPlace({ url, scroll: scrollers().map(markOf) });
    const before = place();
    const back = ss.get('nav.scroll') !== null && before && before.url === url ? before.scroll || [] : [];
    ss.del('nav.scroll');
    api.setPlace({ url, scroll: back });
    window.addEventListener('pagehide', keep);
    window.addEventListener('pageshow', (e) => { if (e.persisted) keep(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
    // The page fills in after it loads, so keep it there for a few seconds, or until it is touched.
    if (back.some(Boolean)) {
      const until = Date.now() + 5000;
      const step = () => {
        scrollers().forEach((el, i) => { if (back[i]) goTo(el, back[i]); });
        if (Date.now() < until) timer = setTimeout(step, 200);
      };
      let timer = setTimeout(step, 150);
      window.addEventListener('pointerdown', () => clearTimeout(timer), { once: true, capture: true });
    }
  }

  if (!IS_START && depth() === null && !IN_LOCK) {
    const from = ss.get('nav.d');
    if (from !== null && document.referrer.startsWith(location.origin)) {
      history.replaceState({ ...history.state, d: Number(from) + 1 }, '');
    }
  }
  mark();
  // The start screen's page is written with the welcome screen showing: keep it out of sight until launcher.js
  // has put up the screen that was asked for, so it doesn't flash by on the way to the menu.
  const nav = performance.getEntriesByType('navigation')[0];
  const saved = nav && nav.type === 'back_forward' && history.state && history.state.screen;
  if (/^#(menu|account)$/.test(location.hash) || ss.get('nav.show') === 'menu' || (saved && saved !== 'welcome') || (IS_START && place() && again())) {
    document.documentElement.classList.add('nav-arriving');
  }

  // A page the browser kept in memory comes back as it was left. If the language, theme or prayer settings were
  // changed meanwhile on another screen, load it afresh.
  const settings = () => {
    try {
      return Object.keys(localStorage).filter((k) => /^(app\.(lang|theme|user)|prayer\.)/.test(k) && k !== 'prayer.setTab')
        .sort().map((k) => k + '=' + localStorage.getItem(k)).join('\n');
    } catch (e) { return ''; }
  };
  window.addEventListener('popstate', () => clearTimeout(fallback));   // it moved, within the same page
  let before = '';
  window.addEventListener('pagehide', () => { clearTimeout(fallback); before = settings(); });
  window.addEventListener('pageshow', (e) => {
    api.leaving = false;
    mark();
    if (!e.persisted || before === settings()) return;
    e.stopImmediatePropagation();
    if (history.state && history.state.screen && ss.get('nav.show') === null) ss.set('nav.show', history.state.screen);
    api.reloading = true;
    location.reload();
  });
})();
