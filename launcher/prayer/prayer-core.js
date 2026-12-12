// ------------------------------------------------------------------
// Prayer times and Hijri dates, calculated on the device (no network needed).
// Shared by the welcome screen (../launcher.js) and the prayer times app (index.html here).
// Needs vendor/adhan.umd.min.js (Adhan, MIT licence) loaded first. Exposes window.Prayer.
//
// Settings live in localStorage 'prayer.settings' and can be preset for every tablet from the
// start screen's Start URL: ?city=riyadh&method=UmmAlQura&asr=shafi&hijri=islamic-umalqura
// ------------------------------------------------------------------
(function () {
  const A = window.adhan;

  // Cities: [id, Arabic, English, latitude, longitude, time zone]
  const CITIES = [
    ['riyadh', 'الرياض', 'Riyadh', 24.7136, 46.6753, 'Asia/Riyadh'],
    ['makkah', 'مكة المكرمة', 'Makkah', 21.4225, 39.8262, 'Asia/Riyadh'],
    ['madinah', 'المدينة المنورة', 'Madinah', 24.4672, 39.6111, 'Asia/Riyadh'],
    ['jeddah', 'جدة', 'Jeddah', 21.5433, 39.1728, 'Asia/Riyadh'],
    ['dammam', 'الدمام', 'Dammam', 26.4207, 50.0888, 'Asia/Riyadh'],
    ['khobar', 'الخبر', 'Al Khobar', 26.2172, 50.1971, 'Asia/Riyadh'],
    ['dhahran', 'الظهران', 'Dhahran', 26.2361, 50.0393, 'Asia/Riyadh'],
    ['jubail', 'الجبيل', 'Jubail', 27.0046, 49.6460, 'Asia/Riyadh'],
    ['ahsa', 'الأحساء', 'Al Ahsa', 25.3833, 49.5833, 'Asia/Riyadh'],
    ['taif', 'الطائف', 'Taif', 21.2703, 40.4158, 'Asia/Riyadh'],
    ['buraydah', 'بريدة', 'Buraydah', 26.3260, 43.9750, 'Asia/Riyadh'],
    ['unaizah', 'عنيزة', 'Unaizah', 26.0843, 43.9935, 'Asia/Riyadh'],
    ['hail', 'حائل', 'Hail', 27.5114, 41.6900, 'Asia/Riyadh'],
    ['tabuk', 'تبوك', 'Tabuk', 28.3835, 36.5662, 'Asia/Riyadh'],
    ['abha', 'أبها', 'Abha', 18.2164, 42.5053, 'Asia/Riyadh'],
    ['khamis', 'خميس مشيط', 'Khamis Mushait', 18.3000, 42.7333, 'Asia/Riyadh'],
    ['jazan', 'جازان', 'Jazan', 16.8892, 42.5511, 'Asia/Riyadh'],
    ['najran', 'نجران', 'Najran', 17.5656, 44.2289, 'Asia/Riyadh'],
    ['baha', 'الباحة', 'Al Baha', 20.0129, 41.4677, 'Asia/Riyadh'],
    ['yanbu', 'ينبع', 'Yanbu', 24.0895, 38.0618, 'Asia/Riyadh'],
    ['arar', 'عرعر', 'Arar', 30.9753, 41.0381, 'Asia/Riyadh'],
    ['sakaka', 'سكاكا', 'Sakaka', 29.9697, 40.2064, 'Asia/Riyadh'],
    ['hafr', 'حفر الباطن', 'Hafar Al-Batin', 28.4328, 45.9708, 'Asia/Riyadh'],
    ['dubai', 'دبي', 'Dubai', 25.2048, 55.2708, 'Asia/Dubai'],
    ['abudhabi', 'أبوظبي', 'Abu Dhabi', 24.4539, 54.3773, 'Asia/Dubai'],
    ['doha', 'الدوحة', 'Doha', 25.2854, 51.5310, 'Asia/Qatar'],
    ['kuwait', 'الكويت', 'Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait'],
    ['manama', 'المنامة', 'Manama', 26.2285, 50.5860, 'Asia/Bahrain'],
    ['muscat', 'مسقط', 'Muscat', 23.5880, 58.3829, 'Asia/Muscat'],
    ['amman', 'عمّان', 'Amman', 31.9539, 35.9106, 'Asia/Amman'],
    ['cairo', 'القاهرة', 'Cairo', 30.0444, 31.2357, 'Africa/Cairo'],
  ];

  // Calculation methods offered, in order; [Adhan name, Arabic, English]
  const METHODS = [
    ['UmmAlQura', 'أم القرى (السعودية)', 'Umm al-Qura (Saudi Arabia)'],
    ['MuslimWorldLeague', 'رابطة العالم الإسلامي', 'Muslim World League'],
    ['Egyptian', 'الهيئة المصرية العامة للمساحة', 'Egyptian General Authority of Survey'],
    ['Dubai', 'دبي (الإمارات)', 'Dubai (UAE)'],
    ['Kuwait', 'الكويت', 'Kuwait'],
    ['Qatar', 'قطر', 'Qatar'],
    ['Karachi', 'جامعة العلوم الإسلامية بكراتشي', 'University of Islamic Sciences, Karachi'],
    ['Turkey', 'رئاسة الشؤون الدينية التركية', 'Diyanet (Turkey)'],
    ['Singapore', 'سنغافورة وماليزيا وإندونيسيا', 'Singapore, Malaysia, Indonesia'],
    ['NorthAmerica', 'أمريكا الشمالية (ISNA)', 'North America (ISNA)'],
    ['MoonsightingCommittee', 'لجنة رؤية الهلال', 'Moonsighting Committee'],
    ['Tehran', 'جامعة طهران', 'University of Tehran'],
  ];

  // Hijri calendars (browser Intl calendars); [id, Arabic, English]
  const HIJRI = [
    ['islamic-umalqura', 'أم القرى (التقويم الرسمي في السعودية)', 'Umm al-Qura (official in Saudi Arabia)'],
    ['islamic-civil', 'الهجري الجدولي (المدني)', 'Tabular Islamic (civil)'],
    ['islamic-tbla', 'الهجري الجدولي (الفلكي)', 'Tabular Islamic (astronomical)'],
    ['islamic', 'الهجري الفلكي', 'Astronomical Islamic'],
  ];

  const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const NAMES = {
    ar: { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', jumuah: 'الجمعة' },
    en: { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: "Jumu'ah" },
  };

  const DEFAULTS = {
    city: 'riyadh', lat: null, lng: null, tz: null, place: '',
    method: 'UmmAlQura', asr: 'shafi', hijri: 'islamic-umalqura', hijriAdjust: 0, clock: '12',
  };

  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  function getSettings() {
    let s = {};
    try { s = JSON.parse(read('prayer.settings') || '{}') || {}; } catch (e) { s = {}; }
    s = { ...DEFAULTS, ...s };
    if (!METHODS.some((m) => m[0] === s.method)) s.method = DEFAULTS.method;
    if (!HIJRI.some((h) => h[0] === s.hijri)) s.hijri = DEFAULTS.hijri;
    s.hijriAdjust = Math.max(-2, Math.min(2, parseInt(s.hijriAdjust, 10) || 0));
    return s;
  }
  function saveSettings(s) { write('prayer.settings', JSON.stringify({ ...getSettings(), ...s })); }

  // Settings from a Start URL (applied by the start screen); unknown values are ignored.
  function applyUrlParams(params) {
    const s = {};
    const city = (params.get('city') || '').toLowerCase();
    if (CITIES.some((c) => c[0] === city)) Object.assign(s, { city, lat: null, lng: null, tz: null, place: '' });
    const method = params.get('method');
    const m = METHODS.find((x) => x[0].toLowerCase() === String(method || '').toLowerCase());
    if (m) s.method = m[0];
    const asr = (params.get('asr') || '').toLowerCase();
    if (asr === 'shafi' || asr === 'hanafi') s.asr = asr;
    const hijri = params.get('hijri');
    if (HIJRI.some((h) => h[0] === hijri)) s.hijri = hijri;
    if (params.has('hijriAdjust')) s.hijriAdjust = parseInt(params.get('hijriAdjust'), 10) || 0;
    if (Object.keys(s).length) saveSettings(s);
  }

  // Where to calculate for: a listed city, or a place saved from the tablet's own location.
  function location(s = getSettings()) {
    if (s.city === 'gps' && typeof s.lat === 'number' && typeof s.lng === 'number') {
      return { lat: s.lat, lng: s.lng, tz: s.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, name: { ar: s.place || 'موقع الجهاز', en: s.place || 'Device location' } };
    }
    const c = CITIES.find((x) => x[0] === s.city) || CITIES[0];
    return { lat: c[3], lng: c[4], tz: c[5], name: { ar: c[1], en: c[2] } };
  }

  // The calendar day (Y, M, D) it is now in the city's time zone.
  function cityToday(tz, base = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(base);
    const get = (t) => parseInt(parts.find((p) => p.type === t).value, 10);
    return { y: get('year'), m: get('month'), d: get('day') };
  }

  // Hijri month number (1-12) of a date in the chosen calendar, with the day adjustment applied.
  function hijriMonth(date, s = getSettings()) {
    const d = new Date(date.getTime() + s.hijriAdjust * 86400000);
    try {
      return parseInt(new Intl.DateTimeFormat('en-u-ca-' + s.hijri + '-nu-latn', { month: 'numeric' }).format(d), 10);
    } catch (e) { return 0; }
  }

  // Prayer times for a calendar day {y, m, d} at the configured place.
  function timesFor(day, s = getSettings()) {
    const loc = location(s);
    const params = A.CalculationMethod[s.method]();
    params.madhab = s.asr === 'hanafi' ? A.Madhab.Hanafi : A.Madhab.Shafi;
    if (Math.abs(loc.lat) > 48) params.highLatitudeRule = A.HighLatitudeRule.recommended(new A.Coordinates(loc.lat, loc.lng));
    const date = new Date(day.y, day.m - 1, day.d);
    // Umm al-Qura: Isha is 120 minutes after Maghrib in Ramadan instead of 90.
    if (s.method === 'UmmAlQura' && hijriMonth(new Date(Date.UTC(day.y, day.m - 1, day.d, 12)), s) === 9) {
      params.adjustments.isha = (params.adjustments.isha || 0) + 30;
    }
    const t = new A.PrayerTimes(new A.Coordinates(loc.lat, loc.lng), date, params);
    const out = {};
    for (const p of PRAYERS) out[p] = t[p];
    return out;
  }

  // Today's times, the next prayer (sunrise excluded) and how long until it.
  function now(s = getSettings(), at = new Date()) {
    const loc = location(s);
    const today = cityToday(loc.tz, at);
    const times = timesFor(today, s);
    let next = PRAYERS.filter((p) => p !== 'sunrise').find((p) => times[p] > at);
    let nextTime = next ? times[next] : null;
    if (!next) {
      const t = new Date(Date.UTC(today.y, today.m - 1, today.d + 1, 12));
      const tomorrow = timesFor({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }, s);
      next = 'fajr';
      nextTime = tomorrow.fajr;
    }
    const current = [...PRAYERS].reverse().find((p) => p !== 'sunrise' && times[p] <= at) || null;
    return { loc, today, times, next, nextTime, current, msLeft: nextTime - at };
  }

  const isFriday = (day) => new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay() === 5;
  function prayerName(p, lang, day) { return p === 'dhuhr' && day && isFriday(day) ? NAMES[lang].jumuah : NAMES[lang][p]; }

  function formatTime(date, lang, s = getSettings()) {
    const loc = location(s);
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', {
      timeZone: loc.tz, hour: 'numeric', minute: '2-digit', hour12: s.clock !== '24',
    }).format(date);
  }

  function formatLeft(ms, lang) {
    const mins = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    const two = (n) => String(n).padStart(2, '0');
    const txt = `${h}:${two(m)}`;
    return txt;                       // Western digits in both languages
  }

  // Hijri date text for a date in the chosen calendar (with the ± day adjustment).
  function hijriText(date, lang, opts, s = getSettings()) {
    const d = new Date(date.getTime() + s.hijriAdjust * 86400000);
    const loc = lang === 'ar' ? 'ar-SA' : 'en';
    try {
      return new Intl.DateTimeFormat(`${loc}-u-ca-${s.hijri}-nu-latn`, { timeZone: location(s).tz, ...(opts || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }).format(d);
    } catch (e) { return ''; }
  }
  function gregText(date, lang, opts, s = getSettings()) {
    return new Intl.DateTimeFormat(`${lang === 'ar' ? 'ar-SA' : 'en-GB'}-u-ca-gregory-nu-latn`, { timeZone: location(s).tz, ...(opts || { day: 'numeric', month: 'long', year: 'numeric' }) }).format(date);
  }

  window.Prayer = {
    CITIES, METHODS, HIJRI, PRAYERS, NAMES, getSettings, saveSettings, applyUrlParams, location,
    cityToday, timesFor, now, prayerName, formatTime, formatLeft, hijriText, gregText, isFriday,
  };
})();
