// ------------------------------------------------------------------
// Prayer clock: today's prayer times on a 24-hour dial (one turn a day), 00:00 at the top.
// Green ticks with labels: the five prayers. Blue ticks: when Fajr, Maghrib and Isha end (sunrise,
// red twilight, midnight). Each prayer's time is a soft pie slice from the centre; the gold hand is the time now in the prayer city.
// Used by the welcome screen and the screensaver page (clock/). Styles: prayer/prayer-clock.css. Needs prayer-core.js.
// ------------------------------------------------------------------
(function () {
  const P = window.Prayer;
  // n = Prayer.now(s, now); s = settings; L = 'ar' | 'en'. Returns the SVG markup.
  function svg(n, s, L, now) {
  const at = now || new Date();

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
  let svg = `<svg viewBox="0 0 480 480" role="img" aria-label="${L === 'ar' ? 'ساعة مواقيت الصلاة' : 'Prayer times clock'}">`;
  svg += `<circle class="pk-face" cx="${C}" cy="${C}" r="${R}"/>`;
  // Each prayer's time as a pie slice from the centre: from when it starts to when it ends
  // (Fajr to sunrise, Dhuhr to Asr, Asr to Maghrib, Maghrib to red twilight, Isha to midnight).
  // The running prayer's slice is a little stronger.
  const until = { fajr: 'sunrise', dhuhr: 'asr', asr: 'maghrib', maghrib: 'shafaq', isha: 'midnight' };
  for (const p of P.LIST) {
    const a = t[p], b = t[until[p]];
    if (!a || !b) continue;
    const h1 = hourOf(a), h2 = hourOf(b);
    const span = (h2 - h1 + 24) % 24;
    const [x1, y1] = pt(h1, R), [x2, y2] = pt(h2, R);
    const now = n.current === p && b > at;
    svg += `<path class="pk-slice pk-${p}${now ? ' now' : ''}" d="M${C},${C} L${f(x1)},${f(y1)} A${R},${R} 0 ${span > 12 ? 1 : 0} 1 ${f(x2)},${f(y2)} Z"/>`;
  }
  // Hour marks; numbers every 3 hours (0-23, Western digits).
  for (let h = 0; h < 24; h++) svg += line(h, h % 3 ? R - 8 : R - 14, R, h % 3 ? 'pk-min' : 'pk-hour');
  for (let h = 0; h < 24; h += 3) { const [x, y] = pt(h, R - 30); svg += `<text class="pk-num" x="${f(x)}" y="${f(y)}">${h}</text>`; }
  // End times (blue), then prayers (green, labelled outside the dial).
  for (const p of Object.keys(P.END_OF)) { const e = t[P.END_OF[p]]; if (e) svg += line(hourOf(e), R - 22, R + 10, 'pk-end'); }
  for (const p of P.LIST) {
    const h = hourOf(t[p]);
    svg += line(h, R - 22, R + 10, 'pk-prayer' + (p === n.next ? ' next' : ''));
    const [x, y] = pt(h, R + 44);
    const time = P.formatTime(t[p], L, s);
    svg += `<text class="pk-label${p === n.next ? ' next' : ''}" x="${f(x)}" y="${f(y - 8)}">${esc(P.NAMES[L][p])}</text>`;
    svg += `<text class="pk-time${p === n.next ? ' next' : ''}" x="${f(x)}" y="${f(y + 12)}">${esc(time)}</text>`;
  }
  // The hand: the time now in the prayer city.
  const [hx, hy] = pt(hourOf(now), R - 18);
  svg += `<line class="pk-hand" x1="${C}" y1="${C}" x2="${f(hx)}" y2="${f(hy)}"/><circle class="pk-hub" cx="${C}" cy="${C}" r="7"/>`;
  return svg + '</svg>';
  }
  function legend(L) {
    return L === 'ar'
      ? '<div class="pk-legend"><span class="lg-prayer">دخول الوقت</span><span class="lg-end">انتهاء الوقت</span></div>'
      : '<div class="pk-legend"><span class="lg-prayer">Prayer time</span><span class="lg-end">Time ends</span></div>';
  }
  window.PrayerClock = { svg, legend };
})();
