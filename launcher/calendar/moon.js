// ------------------------------------------------------------------
// The Moon, calculated on the device (no network): phase, lit fraction, age, the main phases
// (new, first quarter, full, last quarter) and moonrise/moonset for the prayer times place.
// Uses Astronomy Engine (vendor/astronomy.browser.min.js, MIT licence, see vendor/ASTRONOMY-ENGINE-LICENSE),
// which is accurate to about a minute for the main phases. Exposes window.Moon.
// ------------------------------------------------------------------
(function () {
  const A = window.Astronomy;
  const SYNODIC = 29.530588853;

  // The 4 main phases, in Astronomy Engine's quarter order (0 new, 1 first quarter, 2 full, 3 last quarter).
  const QUARTERS = {
    ar: ['المحاق (القمر الجديد)', 'التربيع الأول', 'البدر', 'التربيع الأخير'],
    en: ['New moon', 'First quarter', 'Full moon', 'Last quarter'],
  };
  // In-between phases: after new, after first quarter, after full, after last quarter.
  const BETWEEN = {
    ar: ['هلال متزايد', 'أحدب متزايد', 'أحدب متناقص', 'هلال متناقص'],
    en: ['Waxing crescent', 'Waxing gibbous', 'Waning gibbous', 'Waning crescent'],
  };

  // Phase at a moment: elongation (0 new, 90 first quarter, 180 full, 270 last quarter),
  // lit fraction 0-1, age in days since the last new moon, and whether it is waxing.
  function at(date) {
    const elong = A.MoonPhase(date);
    const frac = A.Illumination(A.Body.Moon, date).phase_fraction;
    let age = null;
    try {
      const prevNew = A.SearchMoonPhase(0, new Date(date.getTime() - 31 * 86400000), 31);
      if (prevNew) {
        // SearchMoonPhase finds the first new moon after its start; step on to the last one before the date.
        let t = prevNew.date, next = A.SearchMoonPhase(0, new Date(t.getTime() + 86400000), 31);
        while (next && next.date <= date) { t = next.date; next = A.SearchMoonPhase(0, new Date(t.getTime() + 86400000), 31); }
        age = (date - t) / 86400000;
      }
    } catch (e) { /* leave age unknown */ }
    if (age === null) age = (elong / 360) * SYNODIC;
    return { elong, frac, age, waxing: elong < 180 };
  }

  // The main phases between two dates: [{ quarter: 0-3, date }].
  function quarters(from, to) {
    const out = [];
    let q = A.SearchMoonQuarter(from);
    while (q && q.time.date < to) { out.push({ quarter: q.quarter, date: q.time.date }); q = A.NextMoonQuarter(q); }
    return out;
  }

  // Name of the phase: a main phase if one falls on this day (dayQuarter), else the in-between name.
  function name(m, lang, dayQuarter) {
    const L = lang === 'ar' ? 'ar' : 'en';
    if (dayQuarter !== undefined && dayQuarter !== null) return QUARTERS[L][dayQuarter];
    return BETWEEN[L][Math.min(3, Math.floor(m.elong / 90))];
  }

  // Moonrise and moonset during the 24 hours from `start` at lat/lng (null when there is none that day).
  function riseSet(start, lat, lng) {
    const obs = new A.Observer(lat, lng, 0);
    const find = (dir) => { try { const t = A.SearchRiseSet(A.Body.Moon, obs, dir, start, 1); return t ? t.date : null; } catch (e) { return null; } };
    return { rise: find(+1), set: find(-1) };
  }

  // The Moon as an SVG: a dark disc with the lit part, as seen from the northern hemisphere
  // (mirrored for the southern). size in px; cls is added to the <svg>.
  let uid = 0;
  function svg(elong, size, opts = {}) {
    const r = 48, c = 50, id = `mg${++uid}`;
    const e = ((elong % 360) + 360) % 360;
    const waxing = e < 180;
    const k = Math.cos((e * Math.PI) / 180);             // 1 new, 0 quarter, -1 full
    const rx = Math.abs(r * k).toFixed(2);
    const gibbous = waxing ? e > 90 : e < 270;
    // Right half (lit side when waxing), then back up along the terminator.
    const lit = `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${gibbous ? 1 : 0} ${c} ${c - r}Z`;
    let flip = !waxing;
    if (opts.southern) flip = !flip;
    const tf = flip ? ` transform="matrix(-1 0 0 1 ${2 * c} 0)"` : '';
    const show = e > 2 && e < 358;                        // a bare dark disc right at new moon
    return `<svg class="moon ${opts.cls || ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#fbf3dc"/><stop offset="0.7" stop-color="#ecd59c"/><stop offset="1" stop-color="#d4ae62"/></radialGradient></defs>
      <circle class="moon-dark" cx="${c}" cy="${c}" r="${r}"/>
      ${show ? `<path d="${lit}" fill="url(#${id})"${tf}/>` : ''}
      <circle class="moon-rim" cx="${c}" cy="${c}" r="${r}" fill="none"/>
    </svg>`;
  }

  window.Moon = { at, quarters, name, riseSet, svg, QUARTERS, SYNODIC };
})();
