// ------------------------------------------------------------------
// Prayer-time alert: when a prayer's time comes in, a banner shows on top of whatever screen is open
// (start screen, apps, screensaver clock, Quran reader) and a short chime plays.
// Each of the five prayers has its own choice, set in Prayer times > Settings:
//   'sound' = banner and chime (default), 'banner' = banner only, 'off' = nothing.
// Saved on the tablet in localStorage 'athan.alerts' (kept until the user chooses Delete my data).
// Start URL preset (applied once, like the prayer presets): &alerts=sound|banner|off for all five,
// or per prayer, e.g. &alerts=fajr:off,dhuhr:sound,asr:sound,maghrib:banner,isha:sound
//
// The banner stays for 10 minutes or until OK is tapped, also when moving between screens. The chime plays
// once, at the prayer time. Sound needs Fully Kiosk's "Autoplay audio" setting (Web Content settings);
// otherwise browsers play it only after the first tap on the page. With Fully's JavaScript Interface
// turned on, the screen is also switched on at the prayer time.
// The chime (sounds/chime.mp3) is made by tools/make_chime.py; no recorded Athan yet.
// Load on every page: <script src="(root)/prayer/athan-alert.js" defer></script>. It loads Adhan and
// prayer-core.js itself if the page has not. Exposes window.AthanAlert.
// ------------------------------------------------------------------
(function () {
  if (window.AthanAlert) return;
  // No alerts for reviewers who opened the Quran reader through the review link (app.review, see quran/app.js).
  try { if (sessionStorage.getItem('app.review') === '1') return; } catch (e) { /* ignore */ }
  const ROOT = (document.currentScript && document.currentScript.src || '').replace(/prayer\/athan-alert\.js.*$/, '');
  const CHIME = ROOT + 'prayer/sounds/chime.mp3';
  const LIST = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const CHOICES = ['sound', 'banner', 'off'];
  const SHOW_MS = 10 * 60000;
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = () => (get('app.lang') === 'en' ? 'en' : 'ar');

  const T = {
    ar: { now: (p) => `حان الآن وقت صلاة ${p}`, ok: 'حسناً', title: 'تنبيه الصلاة' },
    en: { now: (p) => `It is time for ${p} prayer`, ok: 'OK', title: 'Prayer alert' },
  };

  function getAlerts() {
    let a = {};
    try { a = JSON.parse(get('athan.alerts') || '{}') || {}; } catch (e) { a = {}; }
    const out = {};
    LIST.forEach((p) => { out[p] = CHOICES.includes(a[p]) ? a[p] : 'sound'; });
    return out;
  }
  function setAlert(p, v) {
    if (!LIST.includes(p) || !CHOICES.includes(v)) return;
    set('athan.alerts', JSON.stringify({ ...getAlerts(), [p]: v }));
  }

  // Start URL preset, applied once (and again only if it changes), so the user's own choices stay.
  try {
    const q = new URLSearchParams(location.search).get('alerts');
    if (q && get('athan.preset') !== q) {
      const a = getAlerts();
      if (CHOICES.includes(q)) LIST.forEach((p) => { a[p] = q; });
      else q.split(',').forEach((part) => { const [p, v] = part.split(':'); if (LIST.includes(p) && CHOICES.includes(v)) a[p] = v; });
      set('athan.alerts', JSON.stringify(a));
      set('athan.preset', q);
    }
  } catch (e) { /* ignore */ }

  // ---- Sound ----
  let audio = null;
  function chime() {
    try {
      if (!audio) { audio = new Audio(CHIME); audio.preload = 'auto'; }
      audio.currentTime = 0;
      const p = audio.play();
      if (p && p.catch) p.catch(() => fullySound());
    } catch (e) { fullySound(); }
  }
  // Fully Kiosk can play a sound even when the page may not (needs its JavaScript Interface).
  function fullySound() {
    try { if (window.fully && typeof fully.playSound === 'function') fully.playSound(new URL(CHIME, location.href).href, false); } catch (e) { /* ignore */ }
  }
  // Browsers that block autoplay allow sound after any tap, so the first tap on a page unlocks it.
  document.addEventListener('pointerdown', function unlock() {
    try {
      if (!audio) { audio = new Audio(CHIME); audio.preload = 'auto'; }
      audio.muted = true;
      const p = audio.play();
      const done = () => { audio.pause(); audio.muted = false; audio.currentTime = 0; };
      if (p && p.then) p.then(done, () => { audio.muted = false; }); else done();
    } catch (e) { /* ignore */ }
  }, { once: true, capture: true, passive: true });

  // ---- Banner ----
  let banner = null, shownKey = '';
  function css() {
    if (document.getElementById('athan-css')) return;
    const st = document.createElement('style');
    st.id = 'athan-css';
    st.textContent = `
.athan-banner { position: fixed; z-index: 2147483000; top: max(14px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
  width: min(560px, calc(100vw - 24px)); box-sizing: border-box; display: flex; align-items: center; gap: 14px;
  padding: 14px 16px; border-radius: 18px; background: #1f5c3f; color: #f5efe3; border: 2px solid #d4ae62;
  box-shadow: 0 12px 34px rgba(0,0,0,.35); font-family: system-ui, "Segoe UI", Tahoma, sans-serif; animation: athan-in .45s ease-out; }
.athan-banner .athan-icon { flex: none; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: rgba(212,174,98,.18); border: 1.5px solid #d4ae62; }
.athan-banner .athan-icon svg { width: 26px; height: 26px; }
.athan-banner .athan-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.athan-banner .athan-title { font-family: "Amiri", "Segoe UI", Tahoma, serif; font-size: clamp(1.15rem, 3.4vw, 1.5rem); font-weight: 700; line-height: 1.4; color: #fff; }
.athan-banner[dir="ltr"] .athan-title { font-family: "Cormorant Garamond", "Amiri", Georgia, serif; font-weight: 600; }
.athan-banner .athan-sub { font-size: .95rem; color: #d4ae62; font-variant-numeric: tabular-nums; }
.athan-banner .athan-ok { flex: none; font: inherit; font-weight: 700; font-size: 1rem; padding: 10px 18px; border-radius: 12px; border: none; background: #d4ae62; color: #16452f; cursor: pointer; }
:root[data-theme="dark"] .athan-banner { background: #16452f; }
@keyframes athan-in { from { opacity: 0; transform: translate(-50%, -16px); } to { opacity: 1; transform: translate(-50%, 0); } }
@media (prefers-reduced-motion: reduce) { .athan-banner { animation: none; } }`;
    document.head.appendChild(st);
  }
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#d4ae62" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 17V11a6 6 0 0 1 12 0v6"/><path d="M4 17h16"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M12 3v2"/></svg>';

  function show(p, time, key) {
    const P = window.Prayer;
    const l = lang();
    const s = P.getSettings();
    const n = P.now(s);
    hide();
    css();
    banner = document.createElement('div');
    banner.className = 'athan-banner';
    banner.setAttribute('role', 'alert');
    banner.dir = l === 'ar' ? 'rtl' : 'ltr';
    banner.lang = l;
    const name = P.prayerName(p, l, n.today);
    banner.innerHTML = `<div class="athan-icon">${ICON}</div><div class="athan-text"><div class="athan-title"></div><div class="athan-sub"></div></div><button type="button" class="athan-ok"></button>`;
    banner.querySelector('.athan-title').textContent = T[l].now(name);
    banner.querySelector('.athan-sub').textContent = `${P.formatTime(time, l, s)} · ${n.loc.name[l]}`;
    const ok = banner.querySelector('.athan-ok');
    ok.textContent = T[l].ok;
    // The tap stays on the banner (so the screensaver clock does not also close).
    ['pointerdown', 'click'].forEach((ev) => banner.addEventListener(ev, (e) => e.stopPropagation()));
    ok.addEventListener('click', () => { if (key) set('athan.seen', key); hide(); });
    document.body.appendChild(banner);
    shownKey = key;
  }
  function hide() { if (banner) { banner.remove(); banner = null; shownKey = ''; } }

  // ---- Timing ----
  let timer = null;
  function check() {
    const P = window.Prayer;
    if (!P) return;
    const at = new Date();
    let n;
    try { n = P.now(P.getSettings(), at); } catch (e) { return; }
    const alerts = getAlerts();
    const day = `${n.today.y}-${n.today.m}-${n.today.d}`;
    let due = null;
    LIST.forEach((p) => {
      const t = n.times[p];
      if (t && at >= t && at - t < SHOW_MS && alerts[p] !== 'off') due = { p, t, key: `${day}-${p}` };
    });
    if (due && get('athan.seen') !== due.key) {
      if (shownKey !== due.key) {
        show(due.p, due.t, due.key);
        // Sound once per prayer, when its time comes (not again on every screen it is seen on).
        if (alerts[due.p] === 'sound' && get('athan.sounded') !== due.key) { set('athan.sounded', due.key); chime(); }
        try { if (window.fully && typeof fully.turnScreenOn === 'function') fully.turnScreenOn(); } catch (e) { /* ignore */ }
      }
    } else if (banner && shownKey) hide();
    // Next check: at the next prayer time exactly, and at least every 20 s (timers can sleep with the screen).
    clearTimeout(timer);
    const wait = n.nextTime ? Math.max(500, Math.min(20000, n.nextTime - at + 300)) : 20000;
    timer = setTimeout(check, wait);
  }

  // Shows the banner now and plays the chime, for the Try button in settings.
  function preview(p = 'asr') {
    const P = window.Prayer;
    if (!P) return;
    show(p, new Date(), '');
    chime();
  }

  function load(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function start() {
    try {
      if (!window.adhan) await load(ROOT + 'prayer/vendor/adhan.umd.min.js');
      if (!window.Prayer) await load(ROOT + 'prayer/prayer-core.js');
    } catch (e) { return; }
    check();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('storage', (e) => { if (e.key === 'athan.seen' || e.key === 'athan.alerts') check(); });
  }

  window.AthanAlert = { LIST, CHOICES, getAlerts, setAlert, preview, check, hide };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
