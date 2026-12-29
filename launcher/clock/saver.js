// ------------------------------------------------------------------
// Prayer clock screensaver: opens clock/ (the 24-hour prayer clock) on two occasions, in kiosk mode:
//   - the screen comes back on after being off or locked (wake), and
//   - nobody has touched the start screen for a few minutes (idle; default 3, 0 turns it off).
// The clock is locked against accidental taps: holding its marked area opens the welcome screen (lock.js). Used by the start screen (wake and idle) and the prayer times app
// (wake only). Not used in the Quran reader, so reading is never interrupted.
// Start URL settings (remembered): &clockidle=3 (minutes, 0 = off), &clockwake=0 (no clock on wake).
// With Fully Kiosk's JavaScript Interface turned on, Fully's own screenOn event is used as well.
// ------------------------------------------------------------------
(function () {
  const root = document.currentScript.src.replace(/clock\/saver\.js.*$/, '');
  const CLOCK = root + 'clock/';
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  let idleMin = 0, idleTimer = null, paused = false, hiddenAt = 0;

  function show() { if (window.ScreenLock && ScreenLock.isOn()) return; location.href = CLOCK; }
  function resetIdle() {
    clearTimeout(idleTimer);
    if (idleMin > 0 && !paused) idleTimer = setTimeout(show, idleMin * 60000);
  }

  // opts: { idle: true } counts idle minutes too (start screen only).
  function init(opts = {}) {
    if (get('app.clockWake', '1') !== '0') {
      // The screen going off hides the page; coming back after 15 s or more shows the clock.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt > 15000) { hiddenAt = 0; show(); }
      });
      try { if (window.fully && typeof window.fully.bind === 'function') window.fully.bind('screenOn', 'ClockSaver.show();'); } catch (e) { /* ignore */ }
    }
    if (opts.idle) {
      idleMin = Math.max(0, parseInt(get('app.clockIdle', '3'), 10) || 0);
      ['pointerdown', 'keydown', 'wheel', 'input'].forEach((ev) => document.addEventListener(ev, resetIdle, { passive: true }));
      resetIdle();
    }
  }
  // Stops the idle count while someone is typing (e.g. the sign-up form).
  function pause(on) { paused = !!on; resetIdle(); }

  window.ClockSaver = { init, show, pause };
})();
