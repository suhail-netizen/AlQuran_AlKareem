// ------------------------------------------------------------------
// Screen lock against accidental taps (Suhail, 29 Dec 2026). No password.
//
// A padlock beside the Home button of every top bar covers the screen with the 24-hour prayer clock (clock/).
// While it is locked, taps, swipes and keys do nothing; holding the marked area at the bottom for HOLD_MS unlocks and
// shows the same screen again, exactly as it was: the page stays open underneath, so a recitation or broadcast
// carries on playing. Prayer-time alerts still show on top, and their button works.
//
// The screensaver (clock/, opened by clock/saver.js when idle or on wake) is locked the same way; unlocking that one
// opens the start screen, as after any sleep. As Fully's own screensaver page, clock/?saver=1, it is not locked:
// there Fully closes it.
//
// It locks the app only. The power button and the tablet's own pull-down menu are the kiosk browser's business.
// 'app.locked' in sessionStorage puts the lock back if the page underneath changes or reloads; closing the app clears it.
// While locked, nav.js and clock/saver.js do not move to another screen when idle, so the place is kept.
// Load it in <head> after nav.js. In code: ScreenLock.on(), .off(), .isOn() (plain "Lock" is a browser name).
// ------------------------------------------------------------------
(function () {
  const ROOT = new URL('./', document.currentScript.src).href;
  const HOLD_MS = 2000;
  const KEY = 'app.locked';
  if (new URLSearchParams(location.search).has('inlock')) return;      // the clock shown inside the lock itself

  // clock/ itself is the screensaver: it is locked whenever it shows, and unlocking it opens the start screen.
  const ON_CLOCK = location.href.split(/[?#]/)[0].replace(/index\.html$/, '') === ROOT + 'clock/' && !new URLSearchParams(location.search).has('saver');
  const T = {
    ar: { btn: 'قفل', title: 'قفل الشاشة', hint: 'اضغط هنا مطوّلًا لفتح الشاشة', hold: 'استمر بالضغط…' },
    en: { btn: 'Lock', title: 'Lock the screen', hint: 'Press and hold here to unlock', hold: 'Keep holding…' },
  };
  const lang = () => ((document.documentElement.lang || 'ar').slice(0, 2) === 'en' ? 'en' : 'ar');
  const stored = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const store = (on) => { try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
  const PADLOCK = '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>';

  const css = document.createElement('style');
  css.textContent = `
html.lock-arriving body > :not(.lk) { visibility: hidden !important; }
.lk { position: fixed; inset: 0; z-index: 2147482000; background: #0a241a; color: #e9e2d2; visibility: visible;
  touch-action: none; overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent; font-family: "Segoe UI", Tahoma, system-ui, -apple-system, sans-serif; }
.lk.clear { background: none; }
.lk iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none; }
.lk-area { position: absolute; left: 50%; bottom: max(18px, env(safe-area-inset-bottom)); transform: translateX(-50%); overflow: hidden;
  width: min(440px, calc(100vw - 32px)); min-height: 88px; padding: 10px 22px; border: 2px solid #d4ae62; border-radius: 24px;
  display: flex; align-items: center; justify-content: center; gap: 16px; background: #123a2a; color: #f5efe3; font: inherit;
  font-size: clamp(1.1rem, 3vmin, 1.4rem); font-weight: 600; line-height: 1.35; cursor: pointer; touch-action: none; opacity: .8; transition: opacity .3s; }
.lk.awake .lk-area { opacity: 1; }
.lk-area:focus { outline: none; }
.lk-area:focus-visible { outline: 2px solid #f5efe3; outline-offset: 3px; }
.lk-area > * { position: relative; pointer-events: none; }
.lk-area svg { flex: none; width: 40px; height: 40px; fill: none; stroke: #d4ae62; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
/* The area fills with gold-green from the reading side while it is held */
.lk-area .lk-fill { position: absolute; inset: 0; background: #2f7d55; transform: scaleX(0); transform-origin: left; transition: transform .2s; }
.lk-area:dir(rtl) .lk-fill { transform-origin: right; }
.lk.holding .lk-fill { transform: scaleX(1); transition: transform ${HOLD_MS}ms linear; }
/* A touch anywhere else points to the area */
.lk.point .lk-area { animation: lk-point .7s ease-out; }
@keyframes lk-point { 0%, 100% { box-shadow: 0 0 0 0 rgba(212, 174, 98, 0); } 35% { box-shadow: 0 0 0 14px rgba(212, 174, 98, .45); } }
/* Phones: the app bars have no room left, so the padlock is only in the apps menu's and My account's bars */
@media (max-width: 520px) {
  .lock-btn:not(.menu-bar *) { display: none !important; }
  .bar-btn.lock-btn { min-width: 36px !important; padding-inline: 2px !important; }
  .bar-btn.lock-btn span { display: none; }
}
@media print { .lk { display: none; } }`;
  document.head.appendChild(css);

  let box = null, holdTimer = null, dimTimer = null, layer = null, inerted = [];

  const hint = (k) => { if (box) box.querySelector('.lk-hint').textContent = T[lang()][k]; };
  // Any touch brightens the area for a few seconds.
  function wake() {
    if (!box) return;
    box.classList.add('awake');
    clearTimeout(dimTimer);
    dimTimer = setTimeout(() => { if (box) box.classList.remove('awake'); }, 5000);
  }
  function startHold() {
    if (holdTimer || !box) return;
    wake();
    box.classList.add('holding');
    hint('hold');
    holdTimer = setTimeout(off, HOLD_MS);
  }
  function endHold() {
    if (!holdTimer) return;
    clearTimeout(holdTimer);
    holdTimer = null;
    if (box) { box.classList.remove('holding'); hint('hint'); wake(); }
  }
  // Android's Back, where the browser can tell us: it stays locked.
  function guardBack() {
    if (window.Nav) layer = Nav.layer(() => { layer = null; if (box) { wake(); guardBack(); } });
  }
  function onKey(e) {
    if (!box || (e.target.closest && e.target.closest('.athan-banner'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.type === 'keydown') startHold(); else endHold();
  }

  function on() {
    if (box || !document.body) return;
    store(true);
    box = document.createElement('div');
    box.className = ON_CLOCK ? 'lk clear' : 'lk';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = `${ON_CLOCK ? '' : `<iframe src="${ROOT}clock/?inlock=1" tabindex="-1" aria-hidden="true"></iframe>`}
      <button type="button" class="lk-area"><span class="lk-fill"></span><svg viewBox="0 0 24 24" aria-hidden="true">${PADLOCK}</svg><span class="lk-hint"></span></button>`;
    hint('hint');
    const btn = box.querySelector('.lk-area');
    // Nothing that touches the lock may reach the page's own listeners.
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu'].forEach((ev) => {
      box.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (e.cancelable && /^(touchmove|wheel|contextmenu)$/.test(ev)) e.preventDefault();
      }, { passive: false });
    });
    box.addEventListener('pointerdown', (e) => {
      wake();
      if (btn.contains(e.target)) return;
      box.classList.remove('point');
      void box.offsetWidth;            // starts the animation again
      box.classList.add('point');
    });
    btn.addEventListener('pointerdown', (e) => { if (e.button === 0) startHold(); });
    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((ev) => btn.addEventListener(ev, endHold));
    // The page beneath takes no focus or keys (this also closes the on-screen keyboard).
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    inerted = [...document.body.children].filter((el) => !el.inert && !el.classList.contains('athan-banner') && !/^(SCRIPT|STYLE)$/.test(el.tagName));
    inerted.forEach((el) => { el.inert = true; });
    document.body.appendChild(box);
    document.documentElement.classList.remove('lock-arriving');
    guardBack();
    wake();
  }

  function off() {
    clearTimeout(holdTimer);
    clearTimeout(dimTimer);
    holdTimer = null;
    store(false);
    document.documentElement.classList.remove('lock-arriving');
    if (!box) return;
    const old = box;
    box = null;
    if (layer) { layer.done(); layer = null; }
    inerted.forEach((el) => { el.inert = false; });
    inerted = [];
    // The finger is still down: keep the cover, unseen, until it lifts so that nothing underneath is tapped.
    if (ON_CLOCK) { Nav.sleep(); return; }
    old.style.opacity = '0';
    const done = () => { clearTimeout(t); old.remove(); };
    const t = setTimeout(done, 3000);
    ['pointerup', 'pointercancel'].forEach((ev) => window.addEventListener(ev, () => setTimeout(done, 60), { once: true, capture: true }));
    // Every screen counts its idle minutes from the last of these events: start counting again from now.
    document.dispatchEvent(new Event('wheel'));
  }

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  window.addEventListener('blur', endHold);
  // A page the browser kept in memory may come back locked or unlocked differently from how it was left.
  window.addEventListener('pageshow', (e) => { if (e.persisted) { if (stored() || ON_CLOCK) on(); else off(); } });

  // ---- The padlock button, after the first button (Home) of each top bar and with its look ----
  const buttons = [];
  function refresh() {
    const t = T[lang()];
    buttons.forEach((b) => { b.querySelector('span').textContent = t.btn; b.title = t.title; b.setAttribute('aria-label', t.title); });
  }
  function ready() {
    document.querySelectorAll('#home-btn, #menu-settings, #settings-back, #back-btn').forEach((first) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `${first.className} lock-btn`;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${PADLOCK}</svg><span></span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); on(); });
      first.after(b);
      buttons.push(b);
    });
    refresh();
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    if (stored() || ON_CLOCK) on();
  }
  window.ScreenLock = { on, off, isOn: () => !!box || stored() };
  if (stored()) document.documentElement.classList.add('lock-arriving');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
