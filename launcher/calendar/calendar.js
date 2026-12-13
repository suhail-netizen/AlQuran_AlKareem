// Calendar app: a month view with Hijri and Gregorian dates side by side, the Moon's phase
// (calculated on the device by moon.js) and a Hijri <-> Gregorian converter.
// The Hijri calendar, its ± day adjustment, the place and its time zone are the prayer times settings
// (prayer-core.js), so every app shows the same Hijri date. Language and kiosk mode come from the start screen.
(function () {
  const P = window.Prayer, M = window.Moon;
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const AR = lang === 'ar';
  const KIOSK = get('app.kiosk') === '1';
  const DAY = 86400000;

  const T = {
    ar: {
      title: 'التقويم', home: 'الرئيسية', tabMonth: 'الشهر', tabMoon: 'القمر', tabConvert: 'تحويل التاريخ',
      hijriMonth: 'شهر هجري', gregMonth: 'شهر ميلادي', today: 'اليوم', ah: 'هـ',
      lit: 'نسبة الإضاءة', age: 'عمر القمر', moonrise: 'طلوع القمر', moonset: 'غروب القمر', days: (n) => `${n} يوم`,
      none: 'لا يوجد', backToToday: 'العودة إلى اليوم', nextPhases: 'أطوار القمر المقبلة', todayWord: 'اليوم',
      moonNote: 'تُحسب أطوار القمر على الجهاز دون إنترنت (Astronomy Engine). صورة القمر: استوديو التصوير العلمي في ناسا (NASA SVS، ملكية عامة). بداية الشهر الهجري تتبع التقويم المختار، وقد تختلف عن رؤية الهلال.',
      fromGreg: 'من ميلادي إلى هجري', fromHijri: 'من هجري إلى ميلادي', day: 'اليوم', month: 'الشهر', year: 'السنة',
      useToday: 'تاريخ اليوم', showInCalendar: 'عرض في التقويم', change: 'تغيير',
      noDay: (n) => `هذا الشهر ${n} يومًا فقط في التقويم المختار.`, outOfRange: (a, b) => `اختر سنة من ${a} إلى ${b}.`,
      calendar: (name) => `التقويم الهجري: ${name}`, moonDetails: 'تفاصيل القمر', afterMaghrib: 'بدأ اليوم الهجري الجديد بغروب الشمس',
      inDays: (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : n <= 10 ? `بعد ${n} أيام` : `بعد ${n} يومًا`),
      litPct: (p) => `مضاء \u2066${p}%\u2069`,
    },
    en: {
      title: 'Calendar', home: 'Home', tabMonth: 'Month', tabMoon: 'Moon', tabConvert: 'Convert date',
      hijriMonth: 'Hijri month', gregMonth: 'Gregorian month', today: 'Today', ah: 'AH',
      lit: 'Illuminated', age: 'Moon age', moonrise: 'Moonrise', moonset: 'Moonset', days: (n) => `${n} days`,
      none: 'None', backToToday: 'Back to today', nextPhases: 'Next moon phases', todayWord: 'Today',
      moonNote: "Moon phases are calculated on the tablet without the internet (Astronomy Engine). Moon photo: NASA's Scientific Visualization Studio (public domain). Hijri months follow the chosen calendar and can differ from the sighting of the crescent.",
      fromGreg: 'Gregorian to Hijri', fromHijri: 'Hijri to Gregorian', day: 'Day', month: 'Month', year: 'Year',
      useToday: "Today's date", showInCalendar: 'Show in calendar', change: 'Change',
      noDay: (n) => `This month has only ${n} days in the chosen calendar.`, outOfRange: (a, b) => `Choose a year from ${a} to ${b}.`,
      calendar: (name) => `Hijri calendar: ${name}`, moonDetails: 'Moon details', afterMaghrib: 'The new Hijri day began at sunset',
      inDays: (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`),
      litPct: (p) => `${p}% lit`,
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = AR ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');
  if (KIOSK && window.ClockSaver) ClockSaver.init();

  // ---- Days: a Gregorian calendar day is a whole number of days since 1970-01-01 ----
  const settings = () => P.getSettings();
  const tz = () => P.location().tz;
  const loc = () => P.location();
  const dayOf = (ymd) => Date.UTC(ymd.y, ymd.m - 1, ymd.d) / DAY;
  const todayNum = () => dayOf(P.cityToday(tz(), new Date()));
  const ymdOf = (n) => { const d = new Date(n * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() }; };
  const hijriOf = (n) => P.hijriFromDays(n, settings());
  // The moment a day starts (00:00) in the city's time zone.
  function cityMidnight(n) {
    const t = n * DAY;
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz(), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t));
    const g = (k) => parseInt(parts.find((p) => p.type === k).value, 10);
    const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'));
    return new Date(t - (asUtc - t));
  }
  const cityDayOf = (date) => dayOf(P.cityToday(tz(), date));

  // Names
  const GREG_MONTHS = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(`${AR ? 'ar-SA' : 'en-GB'}-u-ca-gregory-nu-latn`, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, i, 15))));
  const GREG_SHORT = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(`${AR ? 'ar-SA' : 'en-GB'}-u-ca-gregory-nu-latn`, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, i, 15))));
  const HIJRI_MONTHS = AR ? P.HIJRI_MONTHS.ar : P.HIJRI_MONTHS.en;
  const HIJRI_SHORT = AR ? P.HIJRI_MONTHS.ar : P.HIJRI_MONTHS.enShort;
  const WEEK_SHORT = AR ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEK_LONG = AR ? P.WEEKDAYS.ar : P.WEEKDAYS.en;
  const comma = AR ? '، ' : ', ';
  const hijriLong = (h) => `${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} ${T.ah}`;
  const gregLong = (g) => `${g.d} ${GREG_MONTHS[g.m - 1]} ${g.y}`;
  const timeText = (date) => (date ? P.formatTime(date, lang) : T.none);

  // Supported range: the Umm al-Qura table (1343-1500 AH, 1924-2077).
  const H_MIN = 1343, H_MAX = 1500, G_MIN = 1925, G_MAX = 2076;

  // ---- State (the chosen tab and month kind are kept; the rest starts at today) ----
  let tab = ['month', 'moon', 'convert'].includes(get('calendar.tab')) ? get('calendar.tab') : 'month';
  let basis = get('calendar.basis') === 'greg' ? 'greg' : 'hijri';
  let selected = todayNum();
  let shown = null;                    // { y, m } of the month on screen, in the basis calendar

  function monthOfDay(n) {
    if (basis === 'hijri') { const h = hijriOf(n); return { y: h.y, m: h.m }; }
    const g = ymdOf(n); return { y: g.y, m: g.m };
  }
  function monthSpan(mo) {
    if (basis === 'hijri') {
      const start = P.daysFromHijri(mo.y, mo.m, 1, settings());
      return { start, len: P.hijriMonthLength(mo.y, mo.m, settings()) };
    }
    const start = Date.UTC(mo.y, mo.m - 1, 1) / DAY;
    return { start, len: Date.UTC(mo.y, mo.m, 1) / DAY - start };
  }
  const step = (mo, k) => { const i = mo.y * 12 + (mo.m - 1) + k; return { y: Math.floor(i / 12), m: (i % 12) + 1 }; };
  const inRange = (mo) => (basis === 'hijri' ? mo.y >= H_MIN && mo.y <= H_MAX : mo.y >= G_MIN && mo.y <= G_MAX);

  // ---- Header and tabs ----
  function header() {
    const n = todayNum();
    const h = hijriOf(n);
    $('today-head').textContent = `${WEEK_LONG[ymdOf(n).wd]}${comma}${hijriLong(h)}`;
    const cal = P.HIJRI.find((c) => c[0] === settings().hijri) || P.HIJRI[0];
    const adj = settings().hijriAdjust;
    $('cal-name').textContent = T.calendar(cal[AR ? 1 : 2]) + (adj ? ` (${adj > 0 ? '+' : ''}${adj})` : '');
  }
  function showTab(t) {
    tab = t; put('calendar.tab', t);
    document.querySelectorAll('.view-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    ['month', 'moon', 'convert'].forEach((v) => { $(`view-${v}`).hidden = v !== t; });
    if (t === 'month') renderMonth();
    if (t === 'moon') renderMoon();
    if (t === 'convert') renderConvert();
  }
  document.querySelectorAll('.view-btn').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ---- Month ----
  $('weekdays').innerHTML = WEEK_SHORT.map((w, i) => `<div class="${i === 5 ? 'fri' : ''}">${w}</div>`).join('');

  function renderMonth() {
    if (!shown) shown = monthOfDay(selected);
    document.querySelectorAll('#basis button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.basis === basis)));
    const { start, len } = monthSpan(shown);
    const end = start + len - 1;
    const today = todayNum();

    // Title: this month, and the other calendar's months it covers.
    if (basis === 'hijri') {
      $('month-name').textContent = `${HIJRI_MONTHS[shown.m - 1]} ${shown.y} ${T.ah}`;
      const a = ymdOf(start), b = ymdOf(end);
      $('month-other').textContent = a.y === b.y
        ? `${GREG_MONTHS[a.m - 1]} – ${GREG_MONTHS[b.m - 1]} ${b.y}`
        : `${GREG_MONTHS[a.m - 1]} ${a.y} – ${GREG_MONTHS[b.m - 1]} ${b.y}`;
    } else {
      $('month-name').textContent = `${GREG_MONTHS[shown.m - 1]} ${shown.y}`;
      const a = hijriOf(start), b = hijriOf(end);
      $('month-other').textContent = a.y === b.y
        ? `${HIJRI_MONTHS[a.m - 1]} – ${HIJRI_MONTHS[b.m - 1]} ${b.y} ${T.ah}`
        : `${HIJRI_MONTHS[a.m - 1]} ${a.y} – ${HIJRI_MONTHS[b.m - 1]} ${b.y} ${T.ah}`;
    }
    $('prev').disabled = !inRange(step(shown, -1));
    $('next').disabled = !inRange(step(shown, 1));
    $('prev').setAttribute('aria-label', AR ? 'الشهر السابق' : 'Previous month');
    $('next').setAttribute('aria-label', AR ? 'الشهر التالي' : 'Next month');

    // The main moon phases that fall on days of this month.
    const phases = {};
    try {
      for (const q of M.quarters(cityMidnight(start - 1), cityMidnight(end + 2))) phases[cityDayOf(q.date)] = q;
    } catch (e) { /* no moon marks */ }

    const grid = $('grid');
    grid.replaceChildren();
    const lead = ymdOf(start).wd;
    for (let i = 0; i < lead; i++) { const b = document.createElement('div'); b.className = 'day blank'; grid.appendChild(b); }
    for (let n = start; n <= end; n++) {
      const g = ymdOf(n), h = hijriOf(n);
      const main = basis === 'hijri' ? h.d : g.d;
      const firstOther = (basis === 'hijri' ? g.d : h.d) === 1 || n === start;
      const other = basis === 'hijri' ? g.d : h.d;
      const otherMonth = firstOther ? (basis === 'hijri' ? GREG_SHORT[g.m - 1] : HIJRI_SHORT[h.m - 1]) : '';
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day' + (g.wd === 5 ? ' fri' : '') + (n === today ? ' today' : '') + (n === selected ? ' sel' : '');
      cell.innerHTML = `<span class="d1"></span><span class="d2${firstOther ? ' first' : ''}"></span>`;
      cell.querySelector('.d1').textContent = main;
      cell.querySelector('.d2').textContent = other;
      // The other calendar's month name on its 1st day (hidden on narrow screens, where the day turns bold).
      if (otherMonth) { const mo = document.createElement('span'); mo.className = 'mon'; mo.textContent = ` ${otherMonth}`; cell.querySelector('.d2').appendChild(mo); }
      const q = phases[n];
      if (q) cell.insertAdjacentHTML('beforeend', M.svg(q.quarter * 90, 16, { southern: loc().lat < 0 }));
      cell.setAttribute('aria-label', `${WEEK_LONG[g.wd]}${comma}${hijriLong(h)}${comma}${gregLong(g)}${q ? ` · ${M.QUARTERS[lang][q.quarter]}` : ''}`);
      cell.addEventListener('click', () => { selected = n; renderMonth(); });
      grid.appendChild(cell);
    }
    $('legend').innerHTML = [0, 1, 2, 3].map((q) => `<span>${M.svg(q * 90, 16, { southern: loc().lat < 0 })}${M.QUARTERS[lang][q]}</span>`).join('');
    renderDay();
  }

  // The chosen day under the month: both dates and the Moon.
  function moonMoment(n) { return n === todayNum() ? new Date() : new Date(cityMidnight(n).getTime() + 12 * 3600000); }
  function dayQuarter(n) {
    try { const q = M.quarters(cityMidnight(n), cityMidnight(n + 1)); return q.length ? q[0].quarter : null; } catch (e) { return null; }
  }
  function renderDay() {
    const n = selected, g = ymdOf(n), h = hijriOf(n);
    const m = M.at(moonMoment(n)), q = dayQuarter(n);
    const card = $('day-card');
    card.innerHTML = `${M.svg(m.elong, 96, { southern: loc().lat < 0 })}
      <div class="day-info"><div class="day-hijri"></div><div class="day-greg"></div><div class="day-moon"></div><div class="day-flag" hidden></div>
      <button class="pill link-btn" type="button"></button></div>`;
    card.querySelector('.day-hijri').textContent = `${WEEK_LONG[g.wd]}${comma}${hijriLong(h)}`;
    card.querySelector('.day-greg').textContent = `${gregLong(g)}${n === todayNum() ? ` · ${T.todayWord}` : ''}`;
    card.querySelector('.day-moon').textContent = `${M.name(m, lang, q)} · ${T.litPct(Math.round(m.frac * 100))}`;
    // With the Hijri day starting at Maghrib, after sunset today already has tomorrow's Hijri date.
    if (n === todayNum() && settings().dayStart === 'sunset') {
      const t = P.timesFor(P.cityToday(tz(), new Date()));
      if (t.maghrib && new Date() >= t.maghrib) {
        const flag = card.querySelector('.day-flag');
        flag.hidden = false;
        flag.textContent = `${T.afterMaghrib}: ${hijriLong(hijriOf(n + 1))}`;
      }
    }
    const btn = card.querySelector('.link-btn');
    btn.textContent = T.moonDetails;
    btn.addEventListener('click', () => showTab('moon'));
  }

  $('prev').addEventListener('click', () => { const s = step(shown, -1); if (inRange(s)) { shown = s; renderMonth(); } });
  $('next').addEventListener('click', () => { const s = step(shown, 1); if (inRange(s)) { shown = s; renderMonth(); } });
  $('today-btn').addEventListener('click', () => { selected = todayNum(); shown = null; renderMonth(); });
  document.querySelectorAll('#basis button').forEach((b) => b.addEventListener('click', () => {
    basis = b.dataset.basis; put('calendar.basis', basis); shown = null; renderMonth();
  }));
  // Swipe the month sideways: towards the reading direction goes forward.
  (function swipe() {
    let x0 = null, y0 = 0;
    const g = $('grid');
    g.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    g.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const forward = AR ? dx > 0 : dx < 0;
      $(forward ? 'next' : 'prev').click();
    });
  })();

  // ---- Moon ----
  function renderMoon() {
    const n = selected, g = ymdOf(n), h = hijriOf(n), at = moonMoment(n);
    const m = M.at(at), q = dayQuarter(n), L = loc();
    $('moon-date').innerHTML = '<b></b><span></span>';
    $('moon-date').querySelector('b').textContent = `${WEEK_LONG[g.wd]}${comma}${hijriLong(h)}`;
    $('moon-date').querySelector('span').textContent = `${gregLong(g)}${n === todayNum() ? ` · ${T.todayWord} ${P.formatTime(at, lang)}` : ''}`;
    $('moon-big').innerHTML = M.svg(m.elong, 300, { southern: L.lat < 0 });
    $('moon-name').textContent = M.name(m, lang, q);
    $('m-lit').textContent = `${Math.round(m.frac * 100)}%`;
    $('m-age').textContent = T.days((Math.round(m.age * 10) / 10).toFixed(1));
    const rs = M.riseSet(cityMidnight(n), L.lat, L.lng);
    const sameDay = (d) => d && cityDayOf(d) === n;
    $('m-rise').textContent = sameDay(rs.rise) ? timeText(rs.rise) : T.none;
    $('m-set').textContent = sameDay(rs.set) ? timeText(rs.set) : T.none;
    $('moon-today').hidden = n === todayNum();

    // The next 4 main phases from that moment.
    const list = $('phases');
    list.replaceChildren();
    const qs = M.quarters(at, new Date(at.getTime() + 40 * DAY)).slice(0, 4);
    for (const p of qs) {
      const pn = cityDayOf(p.date);
      const li = document.createElement('li');
      li.innerHTML = `${M.svg(p.quarter * 90, 36, { southern: L.lat < 0 })}<div><div class="ph-name"></div><div class="ph-date"></div></div><div><div class="ph-time" dir="auto"></div><div class="ph-in"></div></div>`;
      li.querySelector('.ph-name').textContent = M.QUARTERS[lang][p.quarter];
      li.querySelector('.ph-date').textContent = `${WEEK_LONG[ymdOf(pn).wd]}${comma}${hijriLong(hijriOf(pn))} · ${gregLong(ymdOf(pn))}`;
      li.querySelector('.ph-time').textContent = P.formatTime(p.date, lang);
      li.querySelector('.ph-in').textContent = pn >= todayNum() ? T.inDays(pn - todayNum()) : '';
      list.appendChild(li);
    }
  }
  $('moon-today').addEventListener('click', () => { selected = todayNum(); shown = null; renderMoon(); });

  // ---- Converter ----
  let dir = get('calendar.convert') === 'h2g' ? 'h2g' : 'g2h';
  let conv = null;                        // the day number of the converted date, for "Show in calendar"
  function fillSelect(sel, items, value) {
    sel.replaceChildren(...items.map(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; }));
    sel.value = String(value);
  }
  function setInputs(n) {
    if (dir === 'g2h') {
      const g = ymdOf(n);
      fillSelect($('c-month'), GREG_MONTHS.map((t, i) => [i + 1, `${i + 1} · ${t}`]), g.m);
      fillSelect($('c-day'), Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]), g.d);
      $('c-year').value = g.y; $('c-year').min = G_MIN; $('c-year').max = G_MAX;
    } else {
      const h = hijriOf(n);
      fillSelect($('c-month'), HIJRI_MONTHS.map((t, i) => [i + 1, `${i + 1} · ${t}`]), h.m);
      fillSelect($('c-day'), Array.from({ length: 30 }, (_, i) => [i + 1, i + 1]), h.d);
      $('c-year').value = h.y; $('c-year').min = H_MIN; $('c-year').max = H_MAX;
    }
  }
  function convert() {
    const d = parseInt($('c-day').value, 10), m = parseInt($('c-month').value, 10), y = parseInt($('c-year').value, 10);
    const out = $('conv-result');
    conv = null;
    const err = (t) => { out.innerHTML = '<div class="err"></div>'; out.firstChild.textContent = t; $('conv-show').disabled = true; };
    if (dir === 'g2h') {
      if (!(y >= G_MIN && y <= G_MAX)) return err(T.outOfRange(G_MIN, G_MAX));
      const n = Date.UTC(y, m - 1, d) / DAY;
      if (ymdOf(n).d !== d) return err(T.noDay(new Date(Date.UTC(y, m, 0)).getUTCDate()));
      conv = n;
    } else {
      if (!(y >= H_MIN && y <= H_MAX)) return err(T.outOfRange(H_MIN, H_MAX));
      const n = P.daysFromHijri(y, m, d, settings());
      if (n === null) return err(T.noDay(P.hijriMonthLength(y, m, settings())));
      conv = n;
    }
    const g = ymdOf(conv), h = hijriOf(conv);
    out.innerHTML = '<div class="big"></div><div class="sub"></div>';
    out.querySelector('.big').textContent = dir === 'g2h' ? hijriLong(h) : gregLong(g);
    out.querySelector('.sub').textContent = `${WEEK_LONG[g.wd]}${comma}${dir === 'g2h' ? gregLong(g) : hijriLong(h)}`;
    $('conv-show').disabled = false;
  }
  function renderConvert() {
    document.querySelectorAll('#conv-dir button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.dir === dir)));
    setInputs(conv !== null ? conv : selected);
    convert();
  }
  document.querySelectorAll('#conv-dir button').forEach((b) => b.addEventListener('click', () => {
    if (conv === null) conv = selected;
    dir = b.dataset.dir; put('calendar.convert', dir); renderConvert();
  }));
  ['c-day', 'c-month'].forEach((id) => $(id).addEventListener('change', convert));
  $('c-year').addEventListener('input', convert);
  $('conv-today').addEventListener('click', () => { conv = todayNum(); renderConvert(); });
  $('conv-show').addEventListener('click', () => { if (conv === null) return; selected = conv; shown = null; showTab('month'); });

  // ---- Start ----
  header();
  showTab(tab);
  // A new day: move "today" along (only if the user was still on today).
  let lastToday = todayNum();
  setInterval(() => {
    const n = todayNum();
    header();
    if (n !== lastToday) { if (selected === lastToday) { selected = n; shown = null; } lastToday = n; showTab(tab); }
    else if (tab === 'moon' && selected === n) renderMoon();
  }, 60000);

  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('lang-other').textContent = AR ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => { put('app.lang', AR ? 'en' : 'ar'); location.reload(); });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes.
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { location.href = '../'; }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }
})();
