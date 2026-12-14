// ------------------------------------------------------------------
// Light or dark look for every screen. Load it in <head> before the page's own CSS is used,
// so the page never flashes in the wrong colours.
//   localStorage 'app.theme': 'auto' (default: follow the tablet's dark mode), 'light' or 'dark'.
//   Start URL preset: &theme=auto|light|dark (used until the user picks one in My account or the button).
// It also puts a light/dark button next to every language button (see addButtons below).
// ------------------------------------------------------------------
(function () {
  var KEY = 'app.theme', CHOSEN = 'app.themeChosen';
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  try {
    var p = new URLSearchParams(location.search).get('theme');
    if (p && /^(auto|light|dark)$/.test(p) && !get(CHOSEN)) put(KEY, p);
  } catch (e) {}
  function mode() { var m = get(KEY); return m === 'light' || m === 'dark' ? m : 'auto'; }
  function apply() {
    var m = mode();
    var dark = m === 'dark' || (m === 'auto' && !!mq && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    refreshButtons();
    try { window.dispatchEvent(new Event('themechange')); } catch (e) {}
  }
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

  // A light/dark button beside each language button, on every screen (same look as that button).
  // It shows what a tap switches to (a moon and "Dark" while light, a sun and "Light" while dark),
  // the way the language button shows the other language. The tap sets light or dark for every app;
  // "Follow tablet" stays in My account.
  var LANG_BTNS = '#lang-btn, #menu-lang, #settings-lang, .lang-float';
  var MOON = '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  var buttons = [];
  function label() {
    var en = (document.documentElement.lang || 'ar').slice(0, 2) === 'en';
    return isDark() ? (en ? 'Light' : 'فاتح') : (en ? 'Dark' : 'داكن');
  }
  function refreshButtons() {
    if (!buttons) return;               // first apply() runs before the buttons exist
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i], text = label();
      b.querySelector('svg').innerHTML = isDark() ? SUN : MOON;
      b.querySelector('span').textContent = text;
      b.title = text;
      b.setAttribute('aria-label', text);
    }
  }
  function addButtons() {
    var langs = document.querySelectorAll(LANG_BTNS);
    for (var i = 0; i < langs.length; i++) {
      var lb = langs[i];
      if (lb.dataset.themeBtn) continue;
      lb.dataset.themeBtn = '1';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = lb.className + ' theme-btn';
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        window.Theme.set(isDark() ? 'light' : 'dark');
      });
      if (lb.classList.contains('lang-float')) {
        // The floating language button sits in a corner: hold both in one floating row.
        var row = document.createElement('div');
        row.className = 'float-row';
        lb.parentNode.insertBefore(row, lb);
        row.appendChild(b);
        row.appendChild(lb);
      } else {
        lb.parentNode.insertBefore(b, lb);
      }
      buttons.push(b);
    }
    refreshButtons();
    if (window.MutationObserver) {
      new MutationObserver(refreshButtons).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons);
  else addButtons();
  apply();
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
  window.addEventListener('storage', function (e) { if (!e.key || e.key === KEY) apply(); });
  window.Theme = {
    get: mode,
    set: function (m) { put(KEY, m); put(CHOSEN, '1'); apply(); },
    apply: apply,
  };
})();
