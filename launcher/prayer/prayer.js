// ------------------------------------------------------------------
// Prayer times app: today's times with a countdown, a month table with Hijri dates, and settings.
// Calculation and settings: prayer-core.js. Language and kiosk mode come from the start screen.
// Settings open from the Settings button, from the Settings button on the Prayer times tile in the apps menu (prayer/#settings),
// or by holding the title for 3 seconds.
// ------------------------------------------------------------------
(function () {
  const P = window.Prayer;
  const $ = (id) => document.getElementById(id);
  const setting = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lang = setting('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = setting('app.kiosk') === '1';
  const IDLE_MIN = KIOSK ? (parseInt(setting('app.idleMin', '10'), 10) || 0) : 0;

  const T = {
    ar: {
      title: 'مواقيت الصلاة', home: 'الرئيسية', settings: 'الإعدادات', nextPrayer: 'الصلاة القادمة', remaining: 'بعد',
      city: 'المدينة', useLocation: 'استخدام موقع الجهاز', method: 'طريقة الحساب', asr: 'وقت العصر',
      shafi: 'الجمهور (الشافعي والمالكي والحنبلي)', hanafi: 'الحنفي', hijriCal: 'التقويم الهجري',
      hijriAdjust: 'تعديل التاريخ الهجري (أيام)', clock: 'صيغة الوقت', c12: '12 ساعة', c24: '24 ساعة', done: 'تم',
      tomorrow: 'مواقيت الغد', day: 'اليوم', hijriCol: 'هجري', gps: 'موقع الجهاز', locating: 'جارٍ تحديد الموقع…', located: 'تم حفظ موقع الجهاز.',
      noGps: 'تعذّر تحديد الموقع. اختر المدينة من القائمة.',
      ramadanNote: 'في طريقة أم القرى يُؤخَّر العشاء في رمضان إلى 120 دقيقة بعد المغرب تلقائيًا. المواقيت محسوبة فلكيًا وقد تختلف دقيقة أو دقيقتين عن التقويم الرسمي.',
      note: (m, a) => `طريقة الحساب: ${m} · العصر: ${a}`,
    },
    en: {
      title: 'Prayer times', home: 'Home', settings: 'Settings', nextPrayer: 'Next prayer', remaining: 'in',
      city: 'City', useLocation: "Use this device's location", method: 'Calculation method', asr: 'Asr time',
      shafi: "Standard (Shafi'i, Maliki, Hanbali)", hanafi: 'Hanafi', hijriCal: 'Hijri calendar',
      hijriAdjust: 'Hijri date adjustment (days)', clock: 'Time format', c12: '12-hour', c24: '24-hour', done: 'Done',
      tomorrow: "Tomorrow's times", day: 'Day', hijriCol: 'Hijri', gps: 'Device location', locating: 'Finding your location…', located: "Saved this device's location.",
      noGps: 'Could not find the location. Choose a city from the list.',
      ramadanNote: 'With Umm al-Qura, Isha moves to 120 minutes after Maghrib during Ramadan automatically. Times are calculated astronomically and may differ by a minute or two from the official calendar.',
      note: (m, a) => `Method: ${m} · Asr: ${a}`,
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  // ---- Today ----
  function renderToday() {
    const s = P.getSettings();
    const n = P.now(s);
    const at = new Date();
    $('place').textContent = n.loc.name[lang];
    $('hijri').textContent = P.hijriText(at, lang, null, s);
    $('greg').textContent = P.gregText(at, lang, null, s);
    $('next-name').textContent = P.prayerName(n.next, lang, n.today);
    $('next-time').textContent = P.formatTime(n.nextTime, lang, s);
    $('next-left').textContent = P.formatLeft(n.msLeft, lang);
    const list = $('today-list');
    list.replaceChildren();
    // After Isha the list shows tomorrow's times, with a heading that says so.
    $('list-head').hidden = !n.tomorrow;
    for (const p of P.PRAYERS) {
      const li = document.createElement('li');
      li.className = (p === n.next ? 'is-next ' : '') + (p === 'sunrise' ? 'sunrise' : '');
      li.innerHTML = '<span class="name"></span><span class="time"></span>';
      li.querySelector('.name').textContent = P.prayerName(p, lang, n.listDay);
      li.querySelector('.time').textContent = P.formatTime(n.listTimes[p], lang, s);
      list.appendChild(li);
    }
  }

  // ---- Month table (Gregorian month, with the Hijri date of each day) ----
  let month = null;                 // { y, m }
  function renderMonth() {
    const s = P.getSettings();
    const loc = P.location(s);
    const today = P.cityToday(loc.tz);
    if (!month) month = { y: today.y, m: today.m };
    const first = new Date(Date.UTC(month.y, month.m - 1, 1, 12));
    const last = new Date(Date.UTC(month.y, month.m, 0, 12));
    const h1 = P.hijriText(first, lang, { month: 'long' }, s), h2 = P.hijriText(last, lang, { month: 'long', year: 'numeric' }, s);
    $('month-title').textContent = P.gregText(first, lang, { month: 'long', year: 'numeric' }, s) + ' · ' +
      (h2.startsWith(h1) ? h2 : `${h1} – ${h2}`);
    const head = $('month-headrow');
    head.replaceChildren();
    for (const label of [T.day, T.hijriCol, ...P.PRAYERS.map((p) => P.NAMES[lang][p])]) {
      const th = document.createElement('th');
      th.textContent = label;
      head.appendChild(th);
    }
    const body = $('month-body');
    body.replaceChildren();
    const days = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
    for (let d = 1; d <= days; d++) {
      const day = { y: month.y, m: month.m, d };
      const noon = new Date(Date.UTC(day.y, day.m - 1, d, 12));
      const times = P.timesFor(day, s);
      const tr = document.createElement('tr');
      if (day.y === today.y && day.m === today.m && d === today.d) tr.className = 'today';
      if (P.isFriday(day)) tr.classList.add('friday');
      const cells = [
        P.gregText(noon, lang, { weekday: 'short', day: 'numeric' }, s),
        P.hijriText(noon, lang, { day: 'numeric', month: 'short' }, s),
        ...P.PRAYERS.map((p) => P.formatTime(times[p], lang, s).replace(/\s?(ص|م|am|pm|AM|PM)$/, '')),
      ];
      for (const c of cells) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.appendChild(td);
      }
      body.appendChild(tr);
    }
    const m = P.METHODS.find((x) => x[0] === s.method);
    $('method-note').textContent = T.note(m ? m[lang === 'ar' ? 1 : 2] : s.method, T[s.asr]);
    // Scroll the table (not the page) so today's row is in view.
    const cur = body.querySelector('tr.today');
    const wrap = body.closest('.table-wrap');
    wrap.scrollTop = cur ? Math.max(0, cur.offsetTop - wrap.clientHeight / 2) : 0;
  }
  function shiftMonth(delta) {
    const d = new Date(Date.UTC(month.y, month.m - 1 + delta, 1));
    month = { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
    renderMonth();
  }

  // ---- Settings ----
  function fillSelect(sel, items, value) {
    sel.replaceChildren();
    for (const [v, label] of items) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      sel.appendChild(o);
    }
    sel.value = value;
  }
  function openSettings() {
    const s = P.getSettings();
    const cities = P.CITIES.map((c) => [c[0], lang === 'ar' ? c[1] : c[2]]);
    if (s.city === 'gps') cities.unshift(['gps', T.gps]);
    fillSelect($('set-city'), cities, s.city);
    fillSelect($('set-method'), P.METHODS.map((m) => [m[0], lang === 'ar' ? m[1] : m[2]]), s.method);
    fillSelect($('set-asr'), [['shafi', T.shafi], ['hanafi', T.hanafi]], s.asr);
    fillSelect($('set-hijri'), P.HIJRI.map((h) => [h[0], lang === 'ar' ? h[1] : h[2]]), s.hijri);
    $('set-adjust').value = String(s.hijriAdjust);
    fillSelect($('set-clock'), [['12', T.c12], ['24', T.c24]], s.clock);
    $('gps-status').textContent = '';
    $('settings').hidden = false;
    $('scrim').hidden = false;
  }
  function closeSettings() {
    $('settings').hidden = true;
    $('scrim').hidden = true;
  }
  function onSetting() {
    const city = $('set-city').value;
    P.saveSettings({
      ...(city === 'gps' ? {} : { city, lat: null, lng: null, tz: null, place: '' }),
      method: $('set-method').value, asr: $('set-asr').value, hijri: $('set-hijri').value,
      hijriAdjust: parseInt($('set-adjust').value, 10) || 0, clock: $('set-clock').value,
    });
    month = null;
    render();
  }
  function useLocation() {
    if (!navigator.geolocation) { $('gps-status').textContent = T.noGps; return; }
    $('gps-status').textContent = T.locating;
    navigator.geolocation.getCurrentPosition((pos) => {
      P.saveSettings({
        city: 'gps', lat: Math.round(pos.coords.latitude * 10000) / 10000, lng: Math.round(pos.coords.longitude * 10000) / 10000,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone, place: '',
      });
      openSettings();
      $('gps-status').textContent = T.located;
      month = null;
      render();
    }, () => { $('gps-status').textContent = T.noGps; }, { timeout: 15000, maximumAge: 3600000 });
  }

  function render() { renderToday(); renderMonth(); }

  // ---- Wiring ----
  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('settings-btn').addEventListener('click', openSettings);
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    try { localStorage.setItem('app.lang', lang === 'ar' ? 'en' : 'ar'); } catch (e) { /* ignore */ }
    location.reload();
  });
  $('settings-close').addEventListener('click', closeSettings);
  $('scrim').addEventListener('click', closeSettings);
  $('set-gps').addEventListener('click', useLocation);
  ['set-city', 'set-method', 'set-asr', 'set-hijri', 'set-adjust', 'set-clock'].forEach((id) => $(id).addEventListener('change', onSetting));
  $('month-prev').addEventListener('click', () => shiftMonth(-1));
  $('month-next').addEventListener('click', () => shiftMonth(1));
  // Right to left: "previous" sits on the right, so its arrow points right.
  if (lang === 'ar') { $('month-prev').textContent = '›'; $('month-next').textContent = '‹'; }
  $('month-prev').setAttribute('aria-label', lang === 'ar' ? 'الشهر السابق' : 'Previous month');
  $('month-next').setAttribute('aria-label', lang === 'ar' ? 'الشهر التالي' : 'Next month');

  // Holding the title for 3 seconds also opens the settings.
  let hold = null;
  $('title').addEventListener('pointerdown', () => { hold = setTimeout(openSettings, 3000); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => $('title').addEventListener(ev, () => clearTimeout(hold)));
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { location.href = '../'; }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }

  render();
  if (location.hash === '#settings') { openSettings(); history.replaceState(null, '', location.pathname); }
  setInterval(renderToday, 20000);
  // Redraw the month at midnight so "today" moves on.
  let lastDay = P.cityToday(P.location().tz).d;
  setInterval(() => { const d = P.cityToday(P.location().tz).d; if (d !== lastDay) { lastDay = d; month = null; render(); } }, 60000);
})();
