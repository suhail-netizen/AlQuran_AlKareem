// ------------------------------------------------------------------
// Weather from Open-Meteo (https://open-meteo.com): free for non-commercial use, no key, data CC BY 4.0.
// For the prayer times place (prayer-core.js). The last forecast is kept in localStorage 'weather.cache'
// so it still shows offline; it is fetched again when older than 30 minutes.
// Used by the weather app and by the start screen (temperature under the tile).
// ------------------------------------------------------------------
(function () {
  const KEY = 'weather.cache';
  const MAX_AGE = 30 * 60000;
  const API = 'https://api.open-meteo.com/v1/forecast';

  // WMO weather codes: [kind of icon, Arabic, English]
  const CODES = {
    0: ['clear', 'صحو', 'Clear'], 1: ['clear', 'صحو غالبًا', 'Mainly clear'], 2: ['partly', 'غائم جزئيًا', 'Partly cloudy'],
    3: ['cloud', 'غائم', 'Overcast'], 45: ['fog', 'ضباب', 'Fog'], 48: ['fog', 'ضباب متجمد', 'Freezing fog'],
    51: ['drizzle', 'رذاذ خفيف', 'Light drizzle'], 53: ['drizzle', 'رذاذ', 'Drizzle'], 55: ['drizzle', 'رذاذ كثيف', 'Heavy drizzle'],
    56: ['drizzle', 'رذاذ متجمد', 'Freezing drizzle'], 57: ['drizzle', 'رذاذ متجمد', 'Freezing drizzle'],
    61: ['rain', 'مطر خفيف', 'Light rain'], 63: ['rain', 'مطر', 'Rain'], 65: ['rain', 'مطر غزير', 'Heavy rain'],
    66: ['rain', 'مطر متجمد', 'Freezing rain'], 67: ['rain', 'مطر متجمد', 'Freezing rain'],
    71: ['snow', 'ثلج خفيف', 'Light snow'], 73: ['snow', 'ثلج', 'Snow'], 75: ['snow', 'ثلج كثيف', 'Heavy snow'], 77: ['snow', 'حبيبات ثلج', 'Snow grains'],
    80: ['rain', 'زخات مطر خفيفة', 'Light showers'], 81: ['rain', 'زخات مطر', 'Showers'], 82: ['rain', 'زخات مطر غزيرة', 'Heavy showers'],
    85: ['snow', 'زخات ثلج', 'Snow showers'], 86: ['snow', 'زخات ثلج', 'Snow showers'],
    95: ['thunder', 'عاصفة رعدية', 'Thunderstorm'], 96: ['thunder', 'عاصفة رعدية مع برَد', 'Thunderstorm with hail'], 99: ['thunder', 'عاصفة رعدية مع برَد', 'Thunderstorm with hail'],
  };
  const info = (code) => CODES[code] || ['cloud', '—', '—'];
  const text = (code, lang) => info(code)[lang === 'ar' ? 1 : 2];

  // Simple line icons (currentColor); night swaps the sun for a moon.
  function icon(code, isDay = true) {
    const kind = info(code)[0];
    const sun = '<circle cx="24" cy="24" r="8" class="wx-sun"/><path class="wx-sun" d="M24 8v4M24 36v4M8 24h4M36 24h4M12.7 12.7l2.8 2.8M32.5 32.5l2.8 2.8M12.7 35.3l2.8-2.8M32.5 15.5l2.8-2.8"/>';
    const moon = '<path class="wx-moon" d="M30 10a14 14 0 1 0 10 20 11 11 0 1 1-10-20z"/>';
    const smallSun = '<circle cx="17" cy="17" r="6" class="wx-sun"/><path class="wx-sun" d="M17 5v3M5 17h3M8.5 8.5l2 2M25.5 8.5l-2 2"/>';
    const smallMoon = '<path class="wx-moon" d="M21 7a9 9 0 1 0 7 13 7 7 0 1 1-7-13z"/>';
    const cloud = (y = 0) => `<path class="wx-cloud" d="M15 ${34 + y}h20a7 7 0 0 0 0-14 10 10 0 0 0-19 3 6 6 0 0 0-1 11z"/>`;
    const drops = (n, dash) => [14, 22, 30].slice(0, n).map((x) => `<path class="wx-rain"${dash ? ' stroke-dasharray="2 3"' : ''} d="M${x} 38l-2 6"/>`).join('');
    let body;
    switch (kind) {
      case 'clear': body = isDay ? sun : moon; break;
      case 'partly': body = (isDay ? smallSun : smallMoon) + cloud(2); break;
      case 'cloud': body = cloud(); break;
      case 'fog': body = cloud(-6) + '<path class="wx-fog" d="M10 36h28M14 42h20"/>'; break;
      case 'drizzle': body = cloud(-4) + drops(3, true); break;
      case 'rain': body = cloud(-4) + drops(3); break;
      case 'snow': body = cloud(-4) + '<g class="wx-snow"><circle cx="15" cy="40" r="1.6"/><circle cx="23" cy="43" r="1.6"/><circle cx="31" cy="40" r="1.6"/></g>'; break;
      case 'thunder': body = cloud(-4) + '<path class="wx-bolt" d="M25 31l-5 8h5l-3 7"/>'; break;
      default: body = cloud();
    }
    return `<svg class="wx-icon" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
  }

  function place() {
    const loc = window.Prayer.location();
    return { lat: Math.round(loc.lat * 100) / 100, lng: Math.round(loc.lng * 100) / 100, tz: loc.tz, name: loc.name, country: loc.country };
  }
  function cached() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  // The saved forecast if it is for this place (else null).
  function forPlace(p = place()) {
    const c = cached();
    return c && c.lat === p.lat && c.lng === p.lng ? c : null;
  }
  // Fetches a new forecast when the saved one is missing, for another place, or older than 30 minutes.
  // Resolves to the forecast to show (new or saved), or null.
  async function load(force = false) {
    const p = place();
    const c = forPlace(p);
    if (c && !force && Date.now() - c.fetched < MAX_AGE) return c;
    if (!navigator.onLine && c) return c;
    const q = new URLSearchParams({
      latitude: p.lat, longitude: p.lng, timezone: p.tz || 'auto', timeformat: 'unixtime', forecast_days: '7',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day',
      hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset',
    });
    try {
      const res = await fetch(`${API}?${q}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      if (!data.current || !data.daily) throw new Error('bad data');
      const out = { lat: p.lat, lng: p.lng, fetched: Date.now(), data };
      try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* full: show it anyway */ }
      return out;
    } catch (e) {
      return c;
    }
  }
  // One line for a tile: "24° · صحو".
  function short(lang) {
    const c = forPlace();
    if (!c) return '';
    return `${Math.round(c.data.current.temperature_2m)}° · ${text(c.data.current.weather_code, lang)}`;
  }

  window.Weather = { load, forPlace, place, icon, text, short };
})();
