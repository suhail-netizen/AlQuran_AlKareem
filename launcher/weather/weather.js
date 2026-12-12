// Weather app: now, the next 24 hours and 7 days for the prayer times place (Open-Meteo, saved for offline).
// Language and kiosk mode come from the start screen; times follow the prayer times 12/24-hour setting.
(function () {
  const P = window.Prayer, W = window.Weather;
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';

  const T = {
    ar: {
      title: 'الطقس', home: 'الرئيسية', feels: 'المحسوسة', humidity: 'الرطوبة', wind: 'الرياح', uv: 'الأشعة فوق البنفسجية',
      sunrise: 'الشروق', sunset: 'الغروب', hours: 'الساعات القادمة', days: 'الأيام السبعة', today: 'اليوم', now: 'الآن',
      kmh: 'كم/س', high: 'العظمى', low: 'الصغرى', loading: 'جارٍ تحميل الطقس…', failed: 'تعذّر تحميل الطقس الآن. ستُعاد المحاولة تلقائيًا.',
      offline: 'لا يوجد اتصال بالإنترنت ولا توجد بيانات محفوظة بعد. سيظهر الطقس عند الاتصال.',
      updated: (t) => `آخر تحديث ${t}`, stale: ' (دون اتصال، آخر بيانات محفوظة)', source: 'بيانات الطقس: Open-Meteo.com (CC BY 4.0)',
      uvLevel: (u) => (u < 3 ? 'منخفض' : u < 6 ? 'متوسط' : u < 8 ? 'مرتفع' : u < 11 ? 'مرتفع جدًا' : 'شديد'),
      sourceTitle: 'مصدر البيانات', srcPlace: 'المكان', srcCoords: 'الإحداثيات والارتفاع', srcTime: 'وقت القراءة الحالية', srcFetched: 'آخر تحديث على الجهاز',
      srcFrom: 'المصدر', srcFromText: 'Open-Meteo.com، من نماذج الطقس العالمية والوطنية (مثل ECMWF وDWD ICON وNOAA GFS) لهذه الإحداثيات بالضبط. الترخيص CC BY 4.0.',
      srcPlaceFrom: (src) => `(من إعدادات مواقيت الصلاة: ${src})`, m: 'م',
      dirs: ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'],
    },
    en: {
      title: 'Weather', home: 'Home', feels: 'Feels like', humidity: 'Humidity', wind: 'Wind', uv: 'UV index',
      sunrise: 'Sunrise', sunset: 'Sunset', hours: 'Next hours', days: '7 days', today: 'Today', now: 'Now',
      kmh: 'km/h', high: 'High', low: 'Low', loading: 'Loading the weather…', failed: 'Could not load the weather right now. It will try again automatically.',
      offline: 'No internet connection and no saved forecast yet. The weather will show once online.',
      updated: (t) => `Updated ${t}`, stale: ' (offline, last saved forecast)', source: 'Weather data: Open-Meteo.com (CC BY 4.0)',
      uvLevel: (u) => (u < 3 ? 'Low' : u < 6 ? 'Moderate' : u < 8 ? 'High' : u < 11 ? 'Very high' : 'Extreme'),
      sourceTitle: 'Data source', srcPlace: 'Place', srcCoords: 'Coordinates and elevation', srcTime: 'Current reading for', srcFetched: 'Last updated on this tablet',
      srcFrom: 'Source', srcFromText: 'Open-Meteo.com, from global and national weather models (such as ECMWF, DWD ICON and NOAA GFS) for these exact coordinates. Licence CC BY 4.0.',
      srcPlaceFrom: (src) => `(from the prayer times settings: ${src})`, m: 'm',
      dirs: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');
  if (KIOSK && window.ClockSaver) ClockSaver.init();

  const deg = (v) => `${Math.round(v)}°`;
  const time = (unix) => P.formatTime(new Date(unix * 1000), lang);
  // "9 م" / "9 pm" in 12-hour; "21:00" in 24-hour.
  const hourLabel = (unix) => { const t = P.formatTime(new Date(unix * 1000), lang); return P.getSettings().clock === '24' ? t : t.replace(':00', ''); };

  function showPlace() {
    const loc = P.location();
    $('place').textContent = loc.name[lang] + (loc.country ? (lang === 'ar' ? '، ' : ', ') + loc.country[lang] : '');
  }

  function render(f, tried) {
    showPlace();
    if (!f) {
      $('message').textContent = !navigator.onLine ? T.offline : tried ? T.failed : T.loading;
      $('message').hidden = false;
      return;
    }
    const d = f.data, c = d.current, day = d.daily;
    $('message').hidden = true;
    ['now', 'hours-card', 'days-card'].forEach((id) => { $(id).hidden = false; });
    $('now-icon').innerHTML = W.icon(c.weather_code, c.is_day === 1);
    $('now-temp').textContent = deg(c.temperature_2m);
    $('now-text').textContent = W.text(c.weather_code, lang);
    $('now-hilo').textContent = `${T.high} ${deg(day.temperature_2m_max[0])} · ${T.low} ${deg(day.temperature_2m_min[0])}`;
    $('f-feels').textContent = deg(c.apparent_temperature);
    $('f-hum').textContent = `${Math.round(c.relative_humidity_2m)}%`;
    $('f-wind').textContent = `${Math.round(c.wind_speed_10m)} ${T.kmh} · ${T.dirs[Math.round((c.wind_direction_10m || 0) / 45) % 8]}`;
    const uv = day.uv_index_max[0];
    $('f-uv').textContent = uv == null ? '–' : `${Math.round(uv)} · ${T.uvLevel(uv)}`;
    $('f-rise').textContent = time(day.sunrise[0]);
    $('f-set').textContent = time(day.sunset[0]);

    // Next 24 hours, from the current hour.
    const nowSec = Date.now() / 1000;
    const h = d.hourly;
    let start = h.time.findIndex((t) => t + 3600 > nowSec);
    if (start < 0) start = 0;
    const hours = $('hours');
    hours.replaceChildren();
    for (let i = start; i < Math.min(start + 24, h.time.length); i++) {
      const li = document.createElement('li');
      const rain = h.precipitation_probability[i];
      li.innerHTML = `<span class="h-time"></span>${W.icon(h.weather_code[i], h.is_day[i] === 1)}<span class="h-temp" dir="ltr"></span><span class="h-rain"></span>`;
      li.querySelector('.h-time').textContent = i === start ? T.now : hourLabel(h.time[i]);
      li.querySelector('.h-temp').textContent = deg(h.temperature_2m[i]);
      li.querySelector('.h-rain').textContent = rain >= 10 ? `${rain}%` : '';
      hours.appendChild(li);
    }

    // 7 days: name, icon, chance of rain, and a bar from the low to the high on the week's scale.
    const lo = Math.min(...day.temperature_2m_min), hi = Math.max(...day.temperature_2m_max);
    const span = Math.max(1, hi - lo);
    const days = $('days');
    days.replaceChildren();
    day.time.forEach((t, i) => {
      const li = document.createElement('li');
      const rain = day.precipitation_probability_max[i];
      li.innerHTML = `<span class="d-name"></span>${W.icon(day.weather_code[i], true)}<span class="d-rain"></span>
        <span class="d-lo" dir="ltr"></span><span class="d-bar"><i></i></span><span class="d-hi" dir="ltr"></span>`;
      li.querySelector('.d-name').textContent = i === 0 ? T.today : P.gregText(new Date(t * 1000), lang, { weekday: 'long' });
      li.querySelector('.d-name').title = W.text(day.weather_code[i], lang);
      li.querySelector('.d-rain').textContent = rain >= 10 ? `${rain}%` : '';
      li.querySelector('.d-lo').textContent = deg(day.temperature_2m_min[i]);
      li.querySelector('.d-hi').textContent = deg(day.temperature_2m_max[i]);
      const bar = li.querySelector('.d-bar i');
      // Bars grow from the start side (right in Arabic).
      bar.style.insetInlineStart = `${((day.temperature_2m_min[i] - lo) / span) * 100}%`;
      bar.style.width = `${((day.temperature_2m_max[i] - day.temperature_2m_min[i]) / span) * 100}%`;
      days.appendChild(li);
    });

    // Where and when the data comes from.
    $('source-card').hidden = false;
    const loc = P.location(), set = P.getSettings();
    const placeName = loc.name[lang] + (loc.country ? (lang === 'ar' ? '، ' : ', ') + loc.country[lang] : '');
    const how = set.city === 'gps' ? (lang === 'ar' ? 'موقع الجهاز' : "the device's location") : (lang === 'ar' ? 'المدينة المختارة' : 'the chosen city');
    $('s-place').textContent = `${placeName} ${T.srcPlaceFrom(how)}`;
    const ns = f.lat >= 0 ? 'N' : 'S', ew = f.lng >= 0 ? 'E' : 'W';
    $('s-coords').textContent = `${Math.abs(f.lat).toFixed(2)}° ${ns}, ${Math.abs(f.lng).toFixed(2)}° ${ew}` + (d.elevation != null ? ` · ${Math.round(d.elevation)} ${T.m}` : '');
    const when = (ms) => `${P.gregText(new Date(ms), lang, { weekday: 'long', day: 'numeric', month: 'long' })} ${P.formatTime(new Date(ms), lang)}`;
    $('s-time').textContent = c.time ? when(c.time * 1000) : '–';
    $('s-fetched').textContent = when(f.fetched);
    $('s-from').textContent = T.srcFromText;

    const stale = Date.now() - f.fetched > 60 * 60000 && !navigator.onLine;
    $('updated').textContent = `${T.updated(P.formatTime(new Date(f.fetched), lang))}${stale ? T.stale : ''} · ${T.source}`;
  }

  async function refresh(force) { render(await W.load(force), true); }

  render(W.forPlace());
  refresh(false);
  setInterval(() => refresh(false), 10 * 60000);           // fetches only when the saved forecast is 30+ minutes old
  window.addEventListener('online', () => refresh(true));

  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    try { localStorage.setItem('app.lang', lang === 'ar' ? 'en' : 'ar'); } catch (e) { /* ignore */ }
    location.reload();
  });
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
