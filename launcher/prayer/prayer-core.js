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

  const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'shafaq', 'isha', 'midnight'];
  // Shown with the prayers but not prayers themselves (never the "next prayer").
  const NOT_PRAYERS = ['sunrise', 'shafaq', 'midnight'];
  // When the red twilight (الشفق الأحمر) disappears, which ends Maghrib's time. Umm al-Qura's Isha is a fixed
  // 90 minutes after Maghrib, so this is calculated from the sun: by default with the Moonsighting
  // Committee's red-twilight model (Shafaq Ahmar, from observations; built into Adhan), or at a chosen
  // depression angle of the sun below the horizon.
  const SHAFAQ = [
    ['ahmer', 'الشفق الأحمر (نموذج لجنة رؤية الهلال، مبني على الرصد)', 'Red twilight (Moonsighting Committee model, from observations)'],
    ['12', 'انخفاض الشمس 12°', 'Sun 12° below the horizon'],
    ['14', 'انخفاض الشمس 14°', 'Sun 14° below the horizon'],
    ['15', 'انخفاض الشمس 15°', 'Sun 15° below the horizon'],
    ['17', 'انخفاض الشمس 17°', 'Sun 17° below the horizon'],
    ['18', 'انخفاض الشمس 18°', 'Sun 18° below the horizon'],
  ];
  const isPrayer = (p) => !NOT_PRAYERS.includes(p);
  // The five prayers as listed; three show when their time ends on a second line:
  // Fajr at sunrise, Maghrib when the red twilight disappears, Isha at midnight.
  const LIST = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const END_OF = { fajr: 'sunrise', maghrib: 'shafaq', isha: 'midnight' };
  // Each prayer's whole time, start to end, for one-line lists and the clock: Fajr to sunrise, Dhuhr to Asr,
  // Asr to Maghrib, Maghrib to the end of the red twilight, Isha to midnight.
  const SPAN_END = { fajr: 'sunrise', dhuhr: 'asr', asr: 'maghrib', maghrib: 'shafaq', isha: 'midnight' };
  const ENDS = {
    ar: { fajr: 'ينتهي بالشروق', maghrib: 'ينتهي بغياب الشفق الأحمر', isha: 'ينتهي بمنتصف الليل' },
    en: { fajr: 'Ends at sunrise', maghrib: 'Ends when the red twilight fades', isha: 'Ends at midnight' },
  };
  // The night, for midnight (منتصف الليل) and its last third (الثلث الأخير): from sunset to the next
  // sunrise; or, if chosen, from Maghrib to the next Fajr (another common definition).
  const MIDNIGHT = [
    ['sunrise', 'من الغروب إلى الشروق', 'From sunset to sunrise'],
    ['fajr', 'من المغرب إلى الفجر', 'From Maghrib to Fajr'],
  ];
  // Shown in today's list after Isha (not a prayer time).
  const LAST_THIRD = {
    ar: { name: 'الثلث الأخير من الليل (القيام)', starts: 'يبدأ' },
    en: { name: 'Last third of the night (Qiyam)', starts: 'Starts' },
  };
  const NAMES = {
    ar: { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', shafaq: 'غياب الشفق الأحمر', isha: 'العشاء', midnight: 'منتصف الليل', jumuah: 'الجمعة' },
    en: { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', shafaq: 'Red twilight ends', isha: 'Isha', midnight: 'Midnight', jumuah: "Jumu'ah" },
  };

  // The country of each listed city, by its time zone (names as in cities.json).
  const TZ_COUNTRY = {
    'Asia/Riyadh': ['السعودية', 'Saudi Arabia'], 'Asia/Dubai': ['الإمارات العربية المتحدة', 'United Arab Emirates'],
    'Asia/Qatar': ['قطر', 'Qatar'], 'Asia/Kuwait': ['الكويت', 'Kuwait'], 'Asia/Bahrain': ['البحرين', 'Bahrain'],
    'Asia/Muscat': ['عمان', 'Oman'], 'Asia/Amman': ['الأردن', 'Jordan'], 'Africa/Cairo': ['مصر', 'Egypt'],
  };

  // When today's Hijri date moves on: at midnight (00:00), or at Maghrib (the Islamic day starts at sunset).
  const DAY_START = [
    ['midnight', 'منتصف الليل (00:00)', 'Midnight (00:00)'],
    ['sunset', 'المغرب (اليوم الهجري يبدأ بالغروب)', 'Maghrib (the Islamic day starts at sunset)'],
  ];

  const DEFAULTS = {
    city: 'riyadh', lat: null, lng: null, tz: null, place: '', placeAr: '', cc: '', country: '', countryAr: '',
    method: 'UmmAlQura', asr: 'shafi', hijri: 'islamic-umalqura', hijriAdjust: 0, clock: '12', midnight: 'sunrise', shafaq: 'ahmer', dayStart: 'midnight',
  };

  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  function getSettings() {
    let s = {};
    try { s = JSON.parse(read('prayer.settings') || '{}') || {}; } catch (e) { s = {}; }
    s = { ...DEFAULTS, ...s };
    if (!METHODS.some((m) => m[0] === s.method)) s.method = DEFAULTS.method;
    if (!HIJRI.some((h) => h[0] === s.hijri)) s.hijri = DEFAULTS.hijri;
    if (!MIDNIGHT.some((m) => m[0] === s.midnight)) s.midnight = DEFAULTS.midnight;
    if (!SHAFAQ.some((m) => m[0] === String(s.shafaq))) s.shafaq = DEFAULTS.shafaq;
    if (!DAY_START.some((m) => m[0] === s.dayStart)) s.dayStart = DEFAULTS.dayStart;
    s.hijriAdjust = Math.max(-2, Math.min(2, parseInt(s.hijriAdjust, 10) || 0));
    return s;
  }
  function saveSettings(s) { write('prayer.settings', JSON.stringify({ ...getSettings(), ...s })); }

  // Settings from a Start URL (applied by the start screen); unknown values are ignored.
  function applyUrlParams(params) {
    const s = {};
    const city = (params.get('city') || '').toLowerCase();
    if (CITIES.some((c) => c[0] === city)) Object.assign(s, { city, lat: null, lng: null, tz: null, place: '', placeAr: '', cc: '', country: '', countryAr: '' });
    const method = params.get('method');
    const m = METHODS.find((x) => x[0].toLowerCase() === String(method || '').toLowerCase());
    if (m) s.method = m[0];
    const asr = (params.get('asr') || '').toLowerCase();
    if (asr === 'shafi' || asr === 'hanafi') s.asr = asr;
    const hijri = params.get('hijri');
    if (HIJRI.some((h) => h[0] === hijri)) s.hijri = hijri;
    if (params.has('hijriAdjust')) s.hijriAdjust = parseInt(params.get('hijriAdjust'), 10) || 0;
    if (MIDNIGHT.some((m) => m[0] === params.get('midnight'))) s.midnight = params.get('midnight');
    if (SHAFAQ.some((m) => m[0] === params.get('shafaq'))) s.shafaq = params.get('shafaq');
    if (DAY_START.some((m) => m[0] === params.get('daystart'))) s.dayStart = params.get('daystart');
    if (Object.keys(s).length) saveSettings(s);
  }

  // Where to calculate for: a listed city, or a place saved from the tablet's own location.
  function location(s = getSettings()) {
    if (s.city === 'gps' && typeof s.lat === 'number' && typeof s.lng === 'number') {
      return { lat: s.lat, lng: s.lng, tz: s.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, name: { ar: s.place || 'موقع الجهاز', en: s.place || 'Device location' } };
    }
    // A city picked from the world list (cities.json): 'g:<GeoNames id>', with its place saved here.
    if (String(s.city).startsWith('g:') && typeof s.lat === 'number' && typeof s.lng === 'number' && s.tz) {
      return { lat: s.lat, lng: s.lng, tz: s.tz, name: { ar: s.placeAr || s.place, en: s.place }, cc: s.cc,
        country: s.country ? { ar: s.countryAr || s.country, en: s.country } : null };
    }
    const c = CITIES.find((x) => x[0] === s.city) || CITIES[0];
    const k = TZ_COUNTRY[c[5]];
    return { lat: c[3], lng: c[4], tz: c[5], name: { ar: c[1], en: c[2] }, country: k ? { ar: k[0], en: k[1] } : null };
  }

  // The calendar day (Y, M, D) it is now in the city's time zone.
  function cityToday(tz, base = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(base);
    const get = (t) => parseInt(parts.find((p) => p.type === t).value, 10);
    return { y: get('year'), m: get('month'), d: get('day') };
  }

  // ---- Hijri calendars, calculated here so they don't depend on the browser's Intl calendar support ----
  // (Android WebView can format the Hijri day and year but show Gregorian month names and "BC").
  // Umm al-Qura: the official table of month lengths for 1343-1500 AH (1924-2077), from
  // hijri-converter (MIT, see vendor/HIJRI-CONVERTER-LICENSE). Each month is 2 bits: length - 28.
  const UQ_FIRST_YEAR = 1343;
  const UQ_START = 23999 - 40588;   // 1 Muharram 1343 as days since 1970-01-01 (reduced Julian day 23999)
  const UQ_MONTHS = 1896;
  const UQ_BITS =
    'j9l2kmcpj6cth9iqd5klkqd5j6d5p6cqhpj5j9kpimj9j6cpj9j9cpj9j6cpj9ipj9cpj6cqkpcmjacmb6cpj6kpj6cpj6cpj6cp' +
    'l6col6cpj6kpj6cpj6cpj6cpl6cqd6cpj6cpcpl6cpcqcpj6d6cqbacpiqb5l6cpcpkqj6cpipj6cqcpj6cqcmcpkqb6cqcpj6cp' +
    'j6d5jad5j6d5j6cqd6cpj6cpjacpkpcpj6d5j6cqj5cpl6cpd6d6b6cqj5j6d6cpj6d6cpj6d6j5j6j6cmcqj6b6d9j5iqd9ipd6' +
    'j6cpj6j6cpj6j6cmd6j6b6d9j5j6j9ipd6kpcmj9kmb6kpj5j9kpj5j9j9j5j6kpipj9kpipl9ipbaj9cll6j6b6d6j5j6d6d6b6' +
    'd6j5j6j9ipd9kpcmj9kmcpj9j6b6kpj5j9kpipj9kmcpj9j6cpj9kmcmjab5j6kpipjacpcpkqcmcpkpj6cpkpkmcpl6b5jad5ip' +
    'l6cpcqd6cmcqd6cmcqd6b6cqj5j6d9cpiqj6cpd6d6cmcqj6b5kqj5iqd9ipd6j6cmj6j6cpj6d6cmd6j6b6d9j5iqkpipj9kpcp' +
    'j9j6cmj9kmb9jab5j9kpj5j9j9ipj9kpcpjacmb6kqb5j9l5ipkqcpcpkpkmcpj9kpcpkqcmb9l6b5kqd5iqcqipj6d6cpcqd6cm' +
    'cqj6b6d6j5j6d6d5j6d6ipiqd9cmcqj6b6d9j5j6j9cpj6j6cpj6d6ipcqg';
  let uqStarts = null;
  function uqTable() {
    if (uqStarts) return uqStarts;
    const A32 = '0123456789abcdefghijklmnopqrstuv';
    let bits = '';
    for (const ch of UQ_BITS) bits += A32.indexOf(ch).toString(2).padStart(5, '0');
    uqStarts = [UQ_START];
    for (let i = 0; i < UQ_MONTHS; i++) uqStarts.push(uqStarts[i] + 28 + parseInt(bits.substr(i * 2, 2), 2));
    return uqStarts;
  }
  function fromUmmAlQura(days) {
    const t = uqTable();
    if (days < t[0] || days >= t[t.length - 1]) return null;
    let lo = 0, hi = t.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (t[mid] <= days) lo = mid; else hi = mid - 1; }
    return { y: UQ_FIRST_YEAR + Math.floor(lo / 12), m: (lo % 12) + 1, d: days - t[lo] + 1 };
  }
  // Tabular Islamic calendar (30-year cycle, leap years 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29).
  // civil: epoch Friday 16 July 622 (Julian); astronomical ("tbla"): one day earlier.
  function fromTabular(days, astronomical) {
    const epoch = (astronomical ? 1948439 : 1948440) - 2440588;   // Julian day of 1 Muharram 1 -> days since 1970
    const n = days - epoch;
    const y = Math.floor((30 * n + 10646) / 10631);
    const yearStart = (yy) => (yy - 1) * 354 + Math.floor((3 + 11 * yy) / 30);
    let m = Math.min(12, Math.ceil((n - 29 - yearStart(y)) / 29.5) + 1);
    if (m < 1) m = 1;
    const d = n - yearStart(y) - Math.ceil(29.5 * (m - 1)) + 1;
    return { y, m, d };
  }
  // Astronomical ("islamic"): only the browser has it; use its numbers when they look right.
  function fromIntl(days) {
    try {
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' })
        .formatToParts(new Date(days * 86400000 + 43200000));
      const get = (t) => parseInt((parts.find((p) => p.type === t) || {}).value, 10);
      const r = { y: get('year'), m: get('month'), d: get('day') };
      const ref = fromTabular(days, false);
      if (r.m >= 1 && r.m <= 12 && r.d >= 1 && r.d <= 30 && Math.abs(r.y - ref.y) <= 1) return r;
    } catch (e) { /* not supported */ }
    return null;
  }
  // The Hijri date {y, m, d} of a date's calendar day in the city's time zone, with the ± day adjustment.
  function hijriDate(date, s = getSettings()) {
    const day = cityToday(location(s).tz, date);
    return hijriFromDays(Date.UTC(day.y, day.m - 1, day.d) / 86400000, s);
  }
  // The Hijri date {y, m, d, weekday} of a Gregorian day given as days since 1970-01-01 (UTC),
  // in the chosen calendar with the ± day adjustment.
  function hijriFromDays(civilDays, s = getSettings()) {
    const days = civilDays + (s.hijriAdjust || 0);
    let r = null;
    if (s.hijri === 'islamic-civil') r = fromTabular(days, false);
    else if (s.hijri === 'islamic-tbla') r = fromTabular(days, true);
    else if (s.hijri === 'islamic') r = fromIntl(days);
    if (!r) r = fromUmmAlQura(days) || fromTabular(days, false);
    r.weekday = new Date(civilDays * 86400000).getUTCDay();
    return r;
  }
  // The other way: the Gregorian day (days since 1970-01-01) of Hijri y/m/d in the chosen calendar,
  // or null when that month has no such day (e.g. the 30th of a 29-day month).
  function daysFromHijri(y, m, d, s = getSettings()) {
    const epoch = 1948440 - 2440588;
    const guess = epoch + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + Math.ceil(29.5 * (m - 1)) + d - 1 - (s.hijriAdjust || 0);
    for (const k of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const h = hijriFromDays(guess + k, s);
      if (h.y === y && h.m === m && h.d === d) return guess + k;
    }
    return null;
  }
  // Number of days (29 or 30) in Hijri month y/m of the chosen calendar.
  function hijriMonthLength(y, m, s = getSettings()) {
    return daysFromHijri(y, m, 30, s) === null ? 29 : 30;
  }
  const HIJRI_MONTHS = {
    ar: ['المحرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
    en: ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'],
    enShort: ['Muh', 'Saf', 'Rab I', 'Rab II', 'Jum I', 'Jum II', 'Raj', 'Sha', 'Ram', 'Shaw', 'Dhul-Q', 'Dhul-H'],
  };
  const WEEKDAYS = {
    ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };

  // Hijri month number (1-12) of a date in the chosen calendar, with the day adjustment applied.
  function hijriMonth(date, s = getSettings()) {
    try { return hijriDate(date, s).m; } catch (e) { return 0; }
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
    const coords = new A.Coordinates(loc.lat, loc.lng);
    const t = new A.PrayerTimes(coords, date, params);
    const out = {};
    for (const p of PRAYERS) if (!['midnight', 'shafaq'].includes(p)) out[p] = t[p];
    // Red twilight disappears: the Isha of a calculation made just for it.
    let sp;
    if (s.shafaq === 'ahmer') { sp = A.CalculationMethod.MoonsightingCommittee(); sp.shafaq = A.Shafaq.Ahmer; }
    else sp = new A.CalculationParameters('Other', 18, parseFloat(s.shafaq));
    if (params.highLatitudeRule) sp.highLatitudeRule = params.highLatitudeRule;
    const red = new A.PrayerTimes(coords, date, sp).isha;
    out.shafaq = red && !isNaN(red) ? red : null;
    const next = new A.PrayerTimes(coords, new Date(day.y, day.m - 1, day.d + 1), params);
    // Sunset is Maghrib without the method's extra minutes (e.g. Dubai adds 3).
    const extra = ((params.methodAdjustments || {}).maghrib || 0) + ((params.adjustments || {}).maghrib || 0);
    const start = s.midnight === 'fajr' ? t.maghrib : new Date(t.maghrib.getTime() - extra * 60000);
    const end = s.midnight === 'fajr' ? next.fajr : next.sunrise;
    out.midnight = new Date(start.getTime() + Math.round((end - start) / 2 / 60000) * 60000);
    // The last third of the night (الثلث الأخير، وقت القيام): the same night split in three, from the start of its last third.
    out.lastThird = new Date(start.getTime() + Math.round((end - start) * 2 / 3 / 60000) * 60000);
    return out;
  }

  // Today's times, the next prayer (sunrise excluded) and how long until it.
  function now(s = getSettings(), at = new Date()) {
    const loc = location(s);
    const today = cityToday(loc.tz, at);
    const times = timesFor(today, s);
    let next = PRAYERS.filter(isPrayer).find((p) => times[p] > at);
    let nextTime = next ? times[next] : null;
    // After Isha the next prayer is tomorrow's Fajr, so lists show tomorrow's times (listDay/listTimes)
    // and the next prayer matches the list.
    let listDay = today, listTimes = times, tomorrow = false;
    if (!next) {
      const t = new Date(Date.UTC(today.y, today.m - 1, today.d + 1, 12));
      listDay = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
      listTimes = timesFor(listDay, s);
      tomorrow = true;
      next = 'fajr';
      nextTime = listTimes.fajr;
    }
    const current = [...PRAYERS].reverse().find((p) => isPrayer(p) && times[p] <= at) || null;
    return { loc, today, times, next, nextTime, current, msLeft: nextTime - at, listDay, listTimes, tomorrow };
  }

  const isFriday = (day) => new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay() === 5;
  function prayerName(p, lang, day) { return p === 'dhuhr' && day && isFriday(day) ? NAMES[lang].jumuah : NAMES[lang][p]; }

  // The time in the user's format: 12-hour with AM/PM (ص/م in Arabic), or 24-hour with none (00:00-23:59).
  function formatTime(date, lang, s = getSettings()) {
    if (!date || isNaN(date)) return '–';
    const loc = location(s);
    const h24 = s.clock === '24';
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', {
      timeZone: loc.tz, hour: h24 ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: h24 ? 'h23' : 'h12',
    }).format(date);
  }

  function formatLeft(ms, lang) {
    const mins = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    const two = (n) => String(n).padStart(2, '0');
    const txt = `${h}:${two(m)}`;
    return txt;                       // Western digits in both languages
  }

  // While Fajr, Maghrib or Isha is running: when its time ends, from today's times (null otherwise).
  function currentEnd(n, at = new Date(), ends = END_OF) {
    const end = ends[n.current];
    if (!end || !n.times[end] || n.times[end] <= at) return null;
    return { prayer: n.current, end: n.times[end], ms: n.times[end] - at };
  }
  // "in 24 minutes" / "in 2 h 10 min" (Western digits in both languages).
  function formatIn(ms, lang) {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    if (lang === 'ar') return h ? `بعد ${h} س${m ? ` ${m} د` : ''}` : `بعد ${m} دقيقة`;
    return h ? `in ${h} h${m ? ` ${m} min` : ''}` : `in ${m} min`;
  }

  // Today's Hijri date: with the day starting at sunset, it moves on to the next date at Maghrib.
  function hijriNow(at, lang, opts, s = getSettings()) {
    let d = at;
    if (s.dayStart === 'sunset') {
      const t = timesFor(cityToday(location(s).tz, at), s);
      if (t.maghrib && at >= t.maghrib) d = new Date(at.getTime() + 24 * 3600000);
    }
    return hijriText(d, lang, opts, s);
  }

  // Hijri date text in the chosen calendar, with our own month names (Western digits in both languages).
  // opts picks the parts, like Intl: { weekday, day, month: 'long' | 'short', year }; none = the full date.
  function hijriText(date, lang, opts, s = getSettings()) {
    try {
      const h = hijriDate(date, s);
      const o = opts || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      const ar = lang === 'ar';
      const month = o.month ? (ar ? HIJRI_MONTHS.ar : o.month === 'short' ? HIJRI_MONTHS.enShort : HIJRI_MONTHS.en)[h.m - 1] : '';
      const body = [o.day ? String(h.d) : '', month, o.year ? `${h.y} ${ar ? 'هـ' : 'AH'}` : ''].filter(Boolean).join(' ');
      return o.weekday ? `${WEEKDAYS[ar ? 'ar' : 'en'][h.weekday]}${ar ? '، ' : ', '}${body}` : body;
    } catch (e) { return ''; }
  }
  function gregText(date, lang, opts, s = getSettings()) {
    return new Intl.DateTimeFormat(`${lang === 'ar' ? 'ar-SA' : 'en-GB'}-u-ca-gregory-nu-latn`, { timeZone: location(s).tz, ...(opts || { day: 'numeric', month: 'long', year: 'numeric' }) }).format(date);
  }

  window.Prayer = {
    CITIES, METHODS, HIJRI, MIDNIGHT, LAST_THIRD, SHAFAQ, DAY_START, hijriNow, PRAYERS, NOT_PRAYERS, LIST, END_OF, ENDS, SPAN_END, currentEnd, formatIn, NAMES, getSettings, saveSettings, applyUrlParams, location,
    cityToday, timesFor, now, hijriDate, hijriFromDays, daysFromHijri, hijriMonthLength, HIJRI_MONTHS, WEEKDAYS, prayerName, formatTime, formatLeft, hijriText, gregText, isFriday,
  };
})();
