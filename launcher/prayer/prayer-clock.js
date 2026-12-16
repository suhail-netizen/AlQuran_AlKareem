// ------------------------------------------------------------------
// Prayer clock: today's prayer times on a 24-hour dial (one turn a day), 00:00 at the top.
// Thin separation lines run from the centre to the rim along the edges of each prayer's slice (where it starts and
// ends); each prayer's name sits inside its slice and its start time outside the dial. Time marks sit
// outside the rim: hours, longer every 3 hours, and minor marks every 15 minutes. Each prayer's time is a soft pie slice from the centre; the gold hand is the time now in the prayer city.
// The ornamental star bezel (the default) comes from prayer-clock-ornaments.js; ?dial=plain draws the original dial.
// Used by the welcome screen and the screensaver page (clock/). Styles: prayer/prayer-clock.css. Needs prayer-core.js.
// ------------------------------------------------------------------
(function () {
  const P = window.Prayer;
  // n = Prayer.now(s, now); s = settings; L = 'ar' | 'en'. Returns the SVG markup.
  // Dial style: 'star' (the ornamental star bezel, prayer-clock-ornaments.js; the default since Dec 15 2026)
  // or 'plain' (the original dial). ?dial=plain|star in the address chooses, and the tablet keeps it as 'app.dial'.
  const STYLES = ['star', 'plain'];
  function dialStyle() {
    try {
      const q = new URLSearchParams(location.search).get('dial');
      if (q && STYLES.includes(q)) localStorage.setItem('app.dial', q);
      const v = localStorage.getItem('app.dial');
      return STYLES.includes(v) ? v : 'star';
    } catch (e) { return 'star'; }
  }
  function svg(n, s, L, now, style) {
  const at = now || new Date();
  const O = window.PrayerClockOrnaments;
  const ds = O ? (style || dialStyle()) : 'plain';

  const tz = n.loc.tz;
  const hourOf = (d) => {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    const g = (t) => parseInt(parts.find((x) => x.type === t).value, 10);
    return g('hour') + g('minute') / 60;
  };
  const C = 240, R = 150;
  // 00:00 at the top, 12:00 at the bottom.
  const pt = (h, r) => { const a = h * Math.PI / 12; return [C + r * Math.sin(a), C - r * Math.cos(a)]; };
  const f = (v) => v.toFixed(1);
  const line = (h, r1, r2, cls) => { const [x1, y1] = pt(h, r1), [x2, y2] = pt(h, r2); return `<line class="${cls}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`; };
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const t = n.times;
  let svg = `<svg class="pk-${ds}" viewBox="0 0 480 480" role="img" aria-label="${L === 'ar' ? 'ساعة مواقيت الصلاة' : 'Prayer times clock'}">`;
  const g = { C, R, pt, f };
  if (ds !== 'plain') svg += O.under(g);
  else svg += `<circle class="pk-face" cx="${C}" cy="${C}" r="${R}"/>`;
  // Each prayer's time as a pie slice from the centre: from when it starts to when it ends
  // (Fajr to sunrise, Dhuhr to Asr, Asr to Maghrib, Maghrib to red twilight, Isha to midnight).
  // The running prayer's slice is a little stronger.
  const until = P.SPAN_END;
  for (const p of P.LIST) {
    const a = t[p], b = t[until[p]];
    if (!a || !b) continue;
    const h1 = hourOf(a), h2 = hourOf(b);
    const span = (h2 - h1 + 24) % 24;
    const [x1, y1] = pt(h1, R), [x2, y2] = pt(h2, R);
    const now = n.current === p && b > at;
    svg += `<path class="pk-slice pk-${p}${now ? ' now' : ''}" d="M${C},${C} L${f(x1)},${f(y1)} A${R},${R} 0 ${span > 12 ? 1 : 0} 1 ${f(x2)},${f(y2)} Z"/>`;
  }
  // Thin separation lines from the centre to the rim along each slice's edges, where a prayer's time starts and ends
  // (Suhail, Dec 16 2026: they replace the green start and blue end ticks).
  const seps = new Set();
  for (const p of P.LIST) {
    for (const d of [t[p], t[until[p]]]) if (d) seps.add(hourOf(d).toFixed(3));
  }
  for (const h of seps) svg += line(Number(h), 0, R, 'pk-sep');
  if (ds !== 'plain') svg += O.over(g);
  // Time marks on the outside of the rim: every hour, longer every 3 hours, and minor marks every 15 minutes.
  else for (let q = 0; q < 96; q++) {
    const h = q / 4;
    if (q % 4) svg += line(h, R, R + 5, 'pk-quarter');
    else svg += line(h, R, h % 3 ? R + 9 : R + 13, h % 3 ? 'pk-min' : 'pk-hour');
  }
  // Numbers every 3 hours (0-23, Western digits), inside the dial.
  // On the star bezel they sit in the ring itself, so the separation lines never cross them (Suhail, Dec 16 2026).
  for (let h = 0; h < 24; h += 3) { const [x, y] = pt(h, ds === 'plain' ? R - 34 : R + 12.5); svg += `<text class="pk-num" x="${f(x)}" y="${f(y)}">${h}</text>`; }
  // Each prayer's name inside its slice (Suhail, Dec 16 2026), and its start time outside the dial at the start line.
  for (const p of P.LIST) {
    const h = hourOf(t[p]);
    const nx = p === n.next ? ' next' : '';
    const name = P.NAMES[L][p];
    const e = t[until[p]];
    if (e) {
      const span = (hourOf(e) - h + 24) % 24, hm = h + span / 2, r = R * 0.64;
      const [x, y] = pt(hm, r);
      // roughly how wide the name is (viewBox units), against the slice's width at that radius
      const wide = name.length * (L === 'ar' ? 8.5 : 9.5) + 10;
      if (2 * Math.PI * r * span / 24 >= wide) {
        svg += `<text class="pk-name${nx}" x="${f(x)}" y="${f(y)}">${esc(name)}</text>`;
      } else {
        // a narrow slice: the name runs along the slice, from the centre outwards, kept upright on the left half
        const deg = hm * 15 % 360, rot = deg > 180 ? deg + 90 : deg - 90;
        svg += `<text class="pk-name${nx}" x="${f(x)}" y="${f(y)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})">${esc(name)}</text>`;
      }
    }
    // the star bezel is wider, so times sit further out, most at the sides where they are widest
    const [x, y] = pt(h, ds === 'plain' ? R + 30 : R + 42 + 20 * Math.abs(Math.sin(h * Math.PI / 12)));
    svg += `<text class="pk-time${nx}" x="${f(x)}" y="${f(y)}">${esc(P.formatTime(t[p], L, s))}</text>`;
  }
  // The hand: the time now in the prayer city.
  const [hx, hy] = pt(hourOf(now), R - 18);
  if (ds !== 'plain') svg += O.hand(g, hourOf(now));
  else svg += `<line class="pk-hand" x1="${C}" y1="${C}" x2="${f(hx)}" y2="${f(hy)}"/><circle class="pk-hub" cx="${C}" cy="${C}" r="7"/>`;
  return svg + '</svg>';
  }
  // No legend: the separation lines need no key (kept so callers still work).
  function legend() { return ''; }
  window.PrayerClock = { svg, legend, STYLES };
})();
