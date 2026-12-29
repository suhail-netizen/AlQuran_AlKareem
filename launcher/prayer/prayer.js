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
      shafi: 'الجمهور (الشافعي والمالكي والحنبلي)', hanafi: 'الحنفي', hijriCal: 'التقويم الهجري', curPlace: 'المكان الحالي', midnightCalc: 'حساب الليل (لمنتصف الليل والثلث الأخير)', viewDay: 'اليوم', viewMonth: 'الشهر', viewQibla: 'القبلة', qiblaDir: 'اتجاه القبلة', views: 'عرض المواقيت', shafaqCalc: 'غياب الشفق الأحمر', dayStart: 'يتغيّر التاريخ الهجري عند', region: 'المنطقة', country: 'الدولة', cityPick: 'المدينة', search: 'ابحث عن مدينة…', more: (n) => `و${n} مدينة أخرى، اكتب للبحث`, methodSet: (m) => `اختيرت طريقة الحساب المعتادة في هذه الدولة: ${m}. يمكنك تغييرها أدناه.`, noCity: 'لا توجد نتائج.', loadingCities: 'جارٍ تحميل قائمة المدن…',
      hijriAdjust: 'تعديل التاريخ الهجري (أيام)', clock: 'صيغة الوقت', c12: '12 ساعة', c24: '24 ساعة', done: 'تم',
      tomorrow: 'مواقيت الغد', day: 'اليوم', hijriCol: 'هجري', gps: 'موقع الجهاز', locating: 'جارٍ تحديد الموقع…', located: 'تم حفظ موقع الجهاز.',
      noGps: 'تعذّر تحديد الموقع. اختر المدينة من القائمة.',
      ramadanNote: 'في طريقة أم القرى يُؤخَّر العشاء في رمضان إلى 120 دقيقة بعد المغرب تلقائيًا. المواقيت محسوبة فلكيًا وقد تختلف دقيقة أو دقيقتين عن التقويم الرسمي.',
      note: (m, a) => `طريقة الحساب: ${m} · العصر: ${a}`,
      alertsBtn: 'التنبيهات', tabLocation: 'الموقع', tabMethod: 'طريقة الحساب', tabAlerts: 'التنبيهات', alertsHead: 'تنبيه دخول وقت الصلاة', alertsNote: 'يظهر تنبيه على الشاشة عند دخول وقت كل صلاة، مع التكبير أو الأذان كاملًا حسب اختيارك. الأذان كاملًا متاح لكل الصلوات عدا الفجر، ويمكن إيقافه من زر التنبيه.',
      alertAthan: 'تنبيه والأذان كاملًا', alertTakbir: 'تنبيه والتكبير', athanTry: 'تجربة الأذان', takbirTry: 'تجربة التكبير', alertBanner: 'تنبيه بلا صوت', alertOff: 'بدون تنبيه',
    },
    en: {
      title: 'Prayer times', home: 'Home', settings: 'Settings', nextPrayer: 'Next prayer', remaining: 'in',
      city: 'City', useLocation: "Use this device's location", method: 'Calculation method', asr: 'Asr time',
      shafi: "Standard (Shafi'i, Maliki, Hanbali)", hanafi: 'Hanafi', hijriCal: 'Hijri calendar', curPlace: 'Current place', midnightCalc: 'The night (for midnight and its last third)', viewDay: 'Today', viewMonth: 'Month', viewQibla: 'Qibla', qiblaDir: 'Qibla direction', views: 'Show times', shafaqCalc: 'Red twilight ends', dayStart: 'The Hijri date changes at', region: 'Region', country: 'Country', cityPick: 'City', search: 'Search for a city…', more: (n) => `and ${n} more cities, type to search`, methodSet: (m) => `Set to the method usual in this country: ${m}. You can change it below.`, noCity: 'No results.', loadingCities: 'Loading the city list…',
      hijriAdjust: 'Hijri date adjustment (days)', clock: 'Time format', c12: '12-hour', c24: '24-hour', done: 'Done',
      tomorrow: "Tomorrow's times", day: 'Day', hijriCol: 'Hijri', gps: 'Device location', locating: 'Finding your location…', located: "Saved this device's location.",
      noGps: 'Could not find the location. Choose a city from the list.',
      ramadanNote: 'With Umm al-Qura, Isha moves to 120 minutes after Maghrib during Ramadan automatically. Times are calculated astronomically and may differ by a minute or two from the official calendar.',
      note: (m, a) => `Method: ${m} · Asr: ${a}`,
      alertsBtn: 'Alerts', tabLocation: 'Location', tabMethod: 'Method', tabAlerts: 'Alerts', alertsHead: 'Prayer time alerts', alertsNote: 'A banner shows on screen when each prayer time comes in, with the Takbir or the full Athan, as you choose. The full Athan is available for every prayer except Fajr, and can be stopped from the banner.',
      alertAthan: 'Alert and full Athan', alertTakbir: 'Alert and Takbir', athanTry: 'Try the Athan', takbirTry: 'Try the Takbir', alertBanner: 'Alert, no sound', alertOff: 'No alert',
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');
  // Prayer clock screensaver when the screen comes back on (kiosk mode; clock/saver.js).
  if (KIOSK && window.ClockSaver) ClockSaver.init();

  // ---- Today ----
  function renderToday() {
    const s = P.getSettings();
    const n = P.now(s);
    const at = new Date();
    // City and country, e.g. "الرياض، السعودية".
    $('place').textContent = n.loc.name[lang] + (n.loc.country ? (lang === 'ar' ? '، ' : ', ') + n.loc.country[lang] : '');
    // A city saved before country names were kept: look its country up once (cities.json is saved offline).
    if (!n.loc.country && n.loc.cc && !fillCountry.done) fillCountry(n.loc.cc);
    $('hijri').textContent = P.hijriNow(at, lang, null, s);
    $('greg').textContent = P.gregText(at, lang, null, s);
    $('next-name').textContent = P.prayerName(n.next, lang, n.today);
    $('next-time').textContent = P.formatTime(n.nextTime, lang, s);
    $('next-left').textContent = P.formatLeft(n.msLeft, lang);
    const list = $('today-list');
    list.replaceChildren();
    // After Isha the list shows tomorrow's times, with a heading that says so.
    $('list-head').hidden = !n.tomorrow;
    // The running prayer's end: counted down in its row, or under the next prayer once the list shows tomorrow.
    const ce = P.currentEnd(n, at);
    const ceText = ce ? `${P.ENDS[lang][ce.prayer]} ${P.formatIn(ce.ms, lang)}` : '';
    $('cur-end').textContent = ce && n.tomorrow ? `${P.NAMES[lang][ce.prayer]}: ${ceText}` : '';
    for (const p of P.LIST) {
      const li = document.createElement('li');
      if (p === n.next) li.className = 'is-next';
      li.innerHTML = '<span class="name"></span><span class="time"></span>';
      li.querySelector('.name').textContent = P.prayerName(p, lang, n.listDay);
      li.querySelector('.name').prepend(Object.assign(document.createElement('i'), { className: `p-dot ${p}` }));   // colour as on the prayer clock
      li.querySelector('.time').textContent = P.formatTime(n.listTimes[p], lang, s);
      // Fajr, Maghrib and Isha: when their time ends, on a second line.
      const end = P.END_OF[p];
      if (end) {
        const sub = document.createElement('span');
        sub.className = 'ends';
        sub.textContent = `${P.ENDS[lang][p]} ${P.formatTime(n.listTimes[end], lang, s)}`;
        if (ce && !n.tomorrow && ce.prayer === p) {
          const left = document.createElement('b');
          left.className = 'left';
          left.textContent = ` · ${P.formatIn(ce.ms, lang)}`;
          sub.appendChild(left);
          li.classList.add('is-current');
        }
        li.appendChild(sub);
      }
      list.appendChild(li);
    }
    // The last third of the night, after Isha (tonight's, while it is still ahead).
    const li = document.createElement('li');
    li.className = 'extra';
    li.innerHTML = '<span class="name"></span><span class="time"></span>';
    li.querySelector('.name').textContent = P.LAST_THIRD[lang].name;
    li.querySelector('.time').textContent = `${P.LAST_THIRD[lang].starts} ${P.formatTime(n.times.lastThird > at ? n.times.lastThird : n.listTimes.lastThird, lang, s)}`;
    list.appendChild(li);
  }

  // ---- Today, month or Qibla, one at a time on the whole page (the choice is kept) ----
  function showView(v) {
    v = ['month', 'qibla'].includes(v) ? v : 'day';
    document.body.dataset.view = v;
    $('view-day').setAttribute('aria-selected', String(v === 'day'));
    $('view-month').setAttribute('aria-selected', String(v === 'month'));
    $('view-qibla').setAttribute('aria-selected', String(v === 'qibla'));
    try { localStorage.setItem('prayer.view', v); } catch (e) { /* ignore */ }
    if (v === 'month') renderMonth();
    if (window.Qibla) { if (v === 'qibla') Qibla.show(lang); else Qibla.hide(); }
  }

  async function fillCountry(cc) {
    fillCountry.done = true;
    const w = await loadWorld();
    const k = w && w.countries[cc];
    if (k) { P.saveSettings({ country: k.n[1], countryAr: k.n[0] }); renderToday(); }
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
    [T.day, T.hijriCol, ...P.LIST.map((p) => P.NAMES[lang][p])].forEach((label, i) => {
      const th = document.createElement('th');
      th.textContent = label;
      if (i === 1) th.className = 'hj-col';         // hidden on phones: the Hijri date moves under the day
      head.appendChild(th);
    });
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
      const short = (d) => P.formatTime(d, lang, s);   // with AM/PM in 12-hour, none in 24-hour
      const greg = P.gregText(noon, lang, { weekday: 'short', day: 'numeric' }, s);
      const hijri = P.hijriText(noon, lang, { day: 'numeric', month: 'short' }, s);
      // Day cell: the Gregorian day, and on phones the Hijri date under it (its own column is hidden there).
      const dayCell = document.createElement('td');
      dayCell.className = 'day-cell';
      dayCell.innerHTML = '<span class="g"></span><span class="hj-in"></span>';
      dayCell.querySelector('.g').textContent = greg;
      dayCell.querySelector('.hj-in').textContent = hijri;
      tr.appendChild(dayCell);
      const hj = document.createElement('td');
      hj.className = 'hj-col';
      hj.textContent = hijri;
      tr.appendChild(hj);
      for (const p of P.LIST) {
        // Prayer times only (end times are in today's list). In 12-hour mode the AM/PM marker is its own
        // span so phones can hide it: the order of the prayers already says which half of the day it is.
        const td = document.createElement('td');
        const txt = short(times[p]);
        const m = txt.match(/^(.*?\d)(\s*\D+)$/);
        if (m) {
          td.innerHTML = '<span></span><span class="ap"></span>';
          td.firstChild.textContent = m[1];
          td.lastChild.textContent = m[2];
        } else td.textContent = txt;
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
  // The world city list (cities.json, built by tools/build_cities.py) is loaded when settings open.
  let WORLD = null;
  const TZ_COUNTRY = { 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Amman': 'JO', 'Africa/Cairo': 'EG' };
  let pick = { region: 'arab', cc: 'SA' };
  const countryName = (cc) => WORLD.countries[cc].n[lang === 'ar' ? 0 : 1];
  const cityName = (c) => (lang === 'ar' && c[2] ? c[2] : c[1]);
  const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

  async function loadWorld() {
    if (WORLD) return WORLD;
    $('city-hint').textContent = T.loadingCities;
    try { WORLD = await (await fetch('cities.json')).json(); } catch (e) { WORLD = null; }
    $('city-hint').textContent = '';
    return WORLD;
  }
  function fillPlaces() {
    const s = P.getSettings();
    $('cur-place').textContent = P.location(s).name[lang];
    if (!WORLD) return;
    const regions = WORLD.regions.map((r) => [r[0], lang === 'ar' ? r[1] : r[2]]);
    fillSelect($('set-region'), regions, pick.region);
    const ccs = Object.keys(WORLD.countries).filter((cc) => WORLD.countries[cc].r === pick.region)
      .sort((a, b) => countryName(a).localeCompare(countryName(b), lang));
    if (!ccs.includes(pick.cc)) pick.cc = ccs[0];
    fillSelect($('set-country'), ccs.map((cc) => [cc, countryName(cc)]), pick.cc);
    renderCities();
  }
  function renderCities() {
    const list = $('city-list');
    list.replaceChildren();
    if (!WORLD) return;
    const s = P.getSettings();
    const q = fold($('city-search').value.trim());
    const all = WORLD.countries[pick.cc].c;          // biggest first
    const hits = q ? all.filter((c) => fold(c[1]).includes(q) || (c[2] && fold(c[2]).includes(q))) : all;
    const LIMIT = 60;
    for (const c of hits.slice(0, LIMIT)) {
      const li = document.createElement('li');
      li.innerHTML = '<span></span><small></small>';
      li.querySelector('span').textContent = cityName(c);
      if (lang === 'ar' && c[2]) li.querySelector('small').textContent = c[1];
      if (s.city === `g:${c[0]}`) li.classList.add('chosen');
      li.addEventListener('click', () => chooseCity(c));
      list.appendChild(li);
    }
    if (!hits.length || hits.length > LIMIT) {
      const li = document.createElement('li');
      li.className = 'more';
      li.textContent = hits.length ? T.more(hits.length - LIMIT) : T.noCity;
      list.appendChild(li);
    }
  }
  function chooseCity(c) {
    P.saveSettings({ city: `g:${c[0]}`, lat: c[3], lng: c[4], tz: WORLD.tz[c[5]], place: c[1], placeAr: c[2] || '', cc: pick.cc, country: WORLD.countries[pick.cc].n[1], countryAr: WORLD.countries[pick.cc].n[0] });
    month = null;
    render();
    fillPlaces();
  }
  // Picking a country also picks the calculation method (and Asr) usually used there.
  function onCountry() {
    pick.cc = $('set-country').value;
    $('city-search').value = '';
    const k = WORLD.countries[pick.cc];
    const s = P.getSettings();
    if (k.m !== s.method || k.a !== s.asr) {
      P.saveSettings({ method: k.m, asr: k.a });
      $('set-method').value = k.m;
      $('set-asr').value = k.a;
      const m = P.METHODS.find((x) => x[0] === k.m);
      $('city-hint').textContent = T.methodSet(m ? m[lang === 'ar' ? 1 : 2] : k.m);
      month = null;
      render();
    } else $('city-hint').textContent = '';
    renderCities();
  }
  function onRegion() {
    pick.region = $('set-region').value;
    pick.cc = '';
    fillPlaces();
    onCountry();
  }

  async function openSettings(tab) {
    if (!settingsLayer) settingsLayer = Nav.layer(closeSettings);
    showTab(typeof tab === 'string' ? tab : setting('prayer.setTab', 'location'));
    const s = P.getSettings();
    fillSelect($('set-method'), P.METHODS.map((m) => [m[0], lang === 'ar' ? m[1] : m[2]]), s.method);
    fillSelect($('set-asr'), [['shafi', T.shafi], ['hanafi', T.hanafi]], s.asr);
    fillSelect($('set-hijri'), P.HIJRI.map((h) => [h[0], lang === 'ar' ? h[1] : h[2]]), s.hijri);
    $('set-adjust').value = String(s.hijriAdjust);
    fillSelect($('set-clock'), [['12', T.c12], ['24', T.c24]], s.clock);
    fillSelect($('set-daystart'), P.DAY_START.map((m) => [m[0], lang === 'ar' ? m[1] : m[2]]), s.dayStart);
    fillSelect($('set-shafaq'), P.SHAFAQ.map((m) => [m[0], lang === 'ar' ? m[1] : m[2]]), String(s.shafaq));
    fillSelect($('set-midnight'), P.MIDNIGHT.map((m) => [m[0], lang === 'ar' ? m[1] : m[2]]), s.midnight);
    renderAlerts();
    $('gps-status').textContent = '';
    $('city-hint').textContent = '';
    $('city-search').value = '';
    $('city-search').placeholder = T.search;
    $('settings').hidden = false;
    $('scrim').hidden = false;
    fillPlaces();
    if (await loadWorld()) {
      const cc = s.cc || TZ_COUNTRY[P.location(s).tz] || 'SA';
      pick = { cc: WORLD.countries[cc] ? cc : 'SA', region: (WORLD.countries[cc] || WORLD.countries.SA).r };
      fillPlaces();
    }
  }
  // One row per prayer: alert and Athan, alert and Takbir, alert only, or none (saved on the tablet by athan-alert.js).
  function renderAlerts() {
    const box = $('alert-list');
    const A = window.AthanAlert;
    box.textContent = '';
    if (!A) return;
    const a = A.getAlerts();
    const labels = { athan: T.alertAthan, takbir: T.alertTakbir, banner: T.alertBanner, off: T.alertOff };
    A.LIST.forEach((p) => {
      const row = document.createElement('label');
      row.className = 'alert-row';
      const name = document.createElement('span');
      name.className = 'name';
      name.innerHTML = `<i class="dot" style="background: var(--p-${p})"></i>`;
      name.append(P.NAMES[lang][p]);
      const sel = document.createElement('select');
      fillSelect(sel, A.choicesFor(p).map((c) => [c, labels[c]]), a[p]);
      sel.addEventListener('change', () => A.setAlert(p, sel.value));
      row.append(name, sel);
      box.append(row);
    });
  }
  // The Alerts button (and prayer/#alerts): settings open at the alert choices, which come first.
  function openAlerts() { openSettings('alerts'); }
  // Settings tabs: Location, Method, Alerts. The last one used is remembered on the tablet.
  function showTab(tab) {
    if (!['location', 'method', 'alerts'].includes(tab)) tab = 'location';
    document.querySelectorAll('.set-tabs .view-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    ['location', 'method', 'alerts'].forEach((t) => { $(`pane-${t}`).hidden = t !== tab; });
    $('settings').scrollTop = 0;
    try { localStorage.setItem('prayer.setTab', tab); } catch (e) { /* ignore */ }
  }
  // Opened from another screen (the menu tile, My account, the Calendar), Done goes back there.
  let settingsFromElsewhere = false, settingsLayer = null;
  function closeSettings() {
    if (settingsLayer) { settingsLayer.done(); settingsLayer = null; }
    if (settingsFromElsewhere) { settingsFromElsewhere = false; Nav.back('../#menu'); return; }
    $('settings').hidden = true;
    $('scrim').hidden = true;
  }
  function onSetting() {
    P.saveSettings({
      method: $('set-method').value, asr: $('set-asr').value, hijri: $('set-hijri').value,
      hijriAdjust: parseInt($('set-adjust').value, 10) || 0, clock: $('set-clock').value, midnight: $('set-midnight').value, shafaq: $('set-shafaq').value, dayStart: $('set-daystart').value,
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
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone, place: '', placeAr: '', cc: '', country: '', countryAr: '',
      });
      openSettings();
      $('gps-status').textContent = T.located;
      month = null;
      render();
    }, () => { $('gps-status').textContent = T.noGps; }, { timeout: 15000, maximumAge: 3600000 });
  }

  function render() { renderToday(); renderMonth(); if (document.body.dataset.view === 'qibla' && window.Qibla) Qibla.show(lang); }

  // ---- Wiring ----
  $('home-btn').addEventListener('click', () => { Nav.home(); });
  $('settings-btn').addEventListener('click', () => openSettings());
  $('alerts-btn').addEventListener('click', openAlerts);
  document.querySelectorAll('.set-tabs .view-btn').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    try { localStorage.setItem('app.lang', lang === 'ar' ? 'en' : 'ar'); } catch (e) { /* ignore */ }
    location.reload();
  });
  $('settings-close').addEventListener('click', closeSettings);
  $('scrim').addEventListener('click', closeSettings);
  $('set-gps').addEventListener('click', useLocation);
  const tryPrayer = () => (P.now().current && P.LIST.includes(P.now().current) ? P.now().current : 'asr');
  $('takbir-try').addEventListener('click', () => window.AthanAlert && AthanAlert.preview(tryPrayer(), 'takbir'));
  $('athan-try').addEventListener('click', () => window.AthanAlert && AthanAlert.preview(tryPrayer(), 'athan'));
  $('set-region').addEventListener('change', onRegion);
  $('set-country').addEventListener('change', onCountry);
  $('city-search').addEventListener('input', renderCities);
  ['set-method', 'set-asr', 'set-hijri', 'set-adjust', 'set-clock', 'set-midnight', 'set-shafaq', 'set-daystart'].forEach((id) => $(id).addEventListener('change', onSetting));
  $('view-day').addEventListener('click', () => showView('day'));
  $('view-month').addEventListener('click', () => showView('month'));
  $('view-qibla').addEventListener('click', () => showView('qibla'));
  $('q-perm').addEventListener('click', () => window.Qibla && Qibla.askPermission());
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
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { Nav.sleep(); }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }

  render();
  // prayer/#qibla opens the Qibla page directly.
  showView(location.hash === '#qibla' ? 'qibla' : setting('prayer.view', 'day'));
  if (location.hash === '#settings' || location.hash === '#alerts') {
    if (location.hash === '#alerts') openAlerts(); else openSettings();
    settingsFromElsewhere = Nav.depth() > 0;
    history.replaceState(history.state, '', location.pathname);
  }
  setInterval(renderToday, 20000);
  // Redraw the month at midnight so "today" moves on.
  let lastDay = P.cityToday(P.location().tz).d;
  setInterval(() => { const d = P.cityToday(P.location().tz).d; if (d !== lastDay) { lastDay = d; month = null; render(); } }, 60000);
})();
