// ------------------------------------------------------------------
// Light or dark look for every screen. Load it in <head> before the page's own CSS is used,
// so the page never flashes in the wrong colours.
//   localStorage 'app.theme': 'auto' (default: follow the tablet's dark mode), 'light' or 'dark'.
//   Start URL preset: &theme=auto|light|dark (used until the user picks one in My account).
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
  }
  apply();
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
  window.addEventListener('storage', function (e) { if (!e.key || e.key === KEY) apply(); });
  window.Theme = {
    get: mode,
    set: function (m) { put(KEY, m); put(CHOSEN, '1'); apply(); },
    apply: apply,
  };
})();
