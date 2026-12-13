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
    ar: ['المحاق', 'التربيع الأول', 'البدر', 'التربيع الثاني'],
    en: ['New moon', 'First quarter', 'Full moon', 'Last quarter'],
  };
  // In-between phases: after new, after first quarter, after full, after last quarter.
  const BETWEEN = {
    ar: ['الهلال المتزايد', 'الأحدب المتزايد', 'الأحدب المتناقص', 'الهلال المتناقص'],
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

  // The Moon as an SVG: a real photo of the full Moon (moon.webp: NASA's Scientific Visualization Studio,
  // Dial-A-Moon, public domain) with the unlit part in shadow, as seen from the northern hemisphere
  // (turned round for the southern). The dark side keeps a faint earthshine. size in px; cls is added to the <svg>.
  let uid = 0;
  function svg(elong, size, opts = {}) {
    const r = 48, c = 50, id = `mm${++uid}`;
    const e = ((elong % 360) + 360) % 360;
    const waxing = e < 180;
    const k = Math.cos((e * Math.PI) / 180);             // 1 new, 0 quarter, -1 full
    const rx = Math.abs(r * k).toFixed(2);
    const gibbous = waxing ? e > 90 : e < 270;
    // Right half (lit side when waxing), then back up along the terminator.
    const lit = `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${gibbous ? 1 : 0} ${c} ${c - r}Z`;
    const tf = !waxing ? ` transform="matrix(-1 0 0 1 ${2 * c} 0)"` : '';
    const soft = size >= 60 ? 0.9 : 0.35;                 // a soft terminator, sharper on small icons
    const turn = opts.southern ? ` transform="rotate(180 ${c} ${c})"` : '';
    const img = `<image href="${IMG}" x="${c - r}" y="${c - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice"/>`;
    return `<svg class="moon ${opts.cls || ''}" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <clipPath id="${id}c"><circle cx="${c}" cy="${c}" r="${r}"/></clipPath>
        <filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${soft}"/></filter>
        <mask id="${id}m"><path d="${lit}" fill="#fff"${tf} filter="url(#${id}b)"/></mask>
      </defs>
      <g clip-path="url(#${id}c)"${turn}>
        <circle cx="${c}" cy="${c}" r="${r}" fill="#000"/>
        <g class="moon-earthshine">${img}</g>
        <g mask="url(#${id}m)">${img}</g>
      </g>
      <circle class="moon-rim" cx="${c}" cy="${c}" r="${r}" fill="none"/>
    </svg>`;
  }
  // The photo, next to this script (works from any page that loads moon.js).
  const IMG = (document.currentScript && document.currentScript.src) ? new URL('moon.webp', document.currentScript.src).href : 'moon.webp';

  window.Moon = { at, quarters, name, riseSet, svg, QUARTERS, SYNODIC };
})();
