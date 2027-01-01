// Screensaver page (clock/): the 24-hour prayer clock, the time, the dates and the next prayer.
// Language and prayer settings are the tablet's own (from the start screen and the prayer times app).
// The lock screen (../lock.js) shows it after a few minutes untouched, on waking, or when the padlock is tapped.
// As Fully Kiosk's own screensaver page use clock/?saver=1: Fully closes it on a tap, so the page is not locked.
// Otherwise it is locked (../lock.js): holding the marked area goes back, or to the apps menu. The lock screen on
// every page shows this page as clock/?inlock=1.
(function () {
  // Leaves room below for the unlock area (../lock.js).
  if (!new URLSearchParams(location.search).has('saver')) document.body.classList.add('locked');
  const P = window.Prayer;
  const $ = (id) => document.getElementById(id);
  let lang = 'ar';
  function readLang() {
    try { lang = localStorage.getItem('app.lang') === 'en' ? 'en' : 'ar'; } catch (e) { /* ignore */ }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('lock-word').textContent = lang === 'ar' ? 'الشاشة مقفلة' : 'Screen locked';
    document.title = lang === 'ar' ? 'ساعة الصلاة' : 'Prayer clock';
  }
  readLang();

  function draw() {
    const now = new Date();
    const s = P.getSettings();
    const n = P.now(s, now);
    $('time').textContent = P.formatTime(now, lang, s);
    $('time').dir = lang === 'ar' ? 'rtl' : 'ltr';   // Arabic: ص/م on the left of the time
    $('date').textContent = `${P.hijriNow(now, lang, null, s)} · ${P.gregText(now, lang, null, s)}`;
    $('dial').innerHTML = PrayerClock.svg(n, s, lang, now);
    $('next').innerHTML = '';
    const label = document.createElement('span');
    label.textContent = (lang === 'ar' ? 'الصلاة القادمة ' : 'Next prayer ');
    const name = document.createElement('b');
    name.textContent = P.prayerName(n.next, lang, n.today);
    const rest = document.createElement('span');
    rest.textContent = ` ${P.formatTime(n.nextTime, lang, s)} · ${lang === 'ar' ? 'بعد' : 'in'} ${P.formatLeft(n.msLeft, lang)}`;
    $('next').append(label, name, rest);
    // Move a few pixels each minute so nothing stays in one place (screen burn-in).
    const m = now.getMinutes();
    $('stage').style.transform = `translate(${((m * 7) % 21) - 10}px, ${((m * 11) % 21) - 10}px)`;
  }
  draw();
  // Changed on the lock around this page (../lock.js).
  window.addEventListener('storage', (e) => { if (e.key === 'app.lang') { readLang(); draw(); } });
  setInterval(draw, 15000);
  // Left on for hours: reload about once an hour so site updates arrive.
  setTimeout(() => { if (navigator.onLine) location.reload(); }, 60 * 60000);
})();
