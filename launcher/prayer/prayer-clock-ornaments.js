// ------------------------------------------------------------------
// Ornamental star bezel for the prayer clock (prayer-clock.js), drawn here in the Waqf Mutasami identity with the
// 8-point star of the brand pattern (no outside artwork). Suhail chose it on Dec 15 2026; since Dec 16 its colours
// follow the four brand roles: a green rim set with small 8-point stars on the hours and the hour numbers every 3 hours, a faint star
// rosette in the centre and a gold hand with a diamond tip and a star hub.
// under() is drawn before the prayer slices, over() after them (it replaces the time marks), hand() last.
// Colours: prayer-clock.css (.pk-star, --pk-*). Loaded before prayer-clock.js; without it the plain dial is drawn.
// ------------------------------------------------------------------
(function () {
  // 8-point star (two squares, the brand's khatam) at x,y, outer radius r, turned by rot degrees
  function star(x, y, r, rot, f) {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (rot + i * 22.5) * Math.PI / 180, rr = i % 2 ? r * 0.765 : r;
      pts.push(f(x + rr * Math.sin(a)) + ',' + f(y - rr * Math.cos(a)));
    }
    return pts.join(' ');
  }
  // Ring segment between radii r1 and r2, from hour h1 to h2 (clockwise)
  function ring(g, r1, r2, h1, h2) {
    const { pt, f } = g, big = (h2 - h1) > 12 ? 1 : 0;
    const [a, b] = pt(h1, r2), [c, d] = pt(h2, r2), [e, k] = pt(h2, r1), [m, n] = pt(h1, r1);
    return `M${f(a)},${f(b)} A${r2},${r2} 0 ${big} 1 ${f(c)},${f(d)} L${f(e)},${f(k)} A${r1},${r1} 0 ${big} 0 ${f(m)},${f(n)} Z`;
  }
  // Big faint 8-point star interlace in the centre (star inside star, with a ring)
  function rosette(g, r) {
    const { C, f } = g;
    return `<g class="pko-rosette"><polygon points="${star(C, C, r, 0, f)}"/><polygon points="${star(C, C, r * 0.62, 22.5, f)}"/>`
      + `<circle cx="${C}" cy="${C}" r="${f(r * 0.765)}"/><circle cx="${C}" cy="${C}" r="${f(r * 1.08)}"/></g>`;
  }

  function under(g) {
    const { C, R } = g;
    return `<circle class="pko-face" cx="${C}" cy="${C}" r="${R}"/>` + rosette(g, R * 0.56);
  }

  // Bezel: a tinted ring between two lines, set with a star on every hour (bigger every 3 hours) and dots between
  function over(g) {
    const { C, R, pt, f } = g;
    let s = `<path class="pko-bezel" d="${ring(g, R, R + 24, 0, 12)}"/><path class="pko-bezel" d="${ring(g, R, R + 24, 12, 24)}"/>`;
    s += `<circle class="pko-line" cx="${C}" cy="${C}" r="${R}" stroke-width="2.2"/>`;
    s += `<circle class="pko-line" cx="${C}" cy="${C}" r="${R + 24}" stroke-width="1.4"/>`;
    for (let q = 0; q < 96; q++) {
      const h = q / 4, [x, y] = pt(h, R + 12);
      // every 3 hours the hour number sits here instead (prayer-clock.js)
      if (q % 12 === 0) continue;
      if (q % 4 === 0) s += `<polygon class="pko-smallstar" stroke-width="1.1" points="${star(x, y, 4.6, h * 15, f)}"/>`;
      else s += `<circle class="pko-dot${q % 2 ? ' dim' : ''}" cx="${f(x)}" cy="${f(y)}" r="${q % 2 ? 1 : 1.6}"/>`;
    }
    return s;
  }

  // Gold hand with a diamond near the tip and an 8-point star hub, pointing at hour h
  function hand(g, h) {
    const { C, R, f } = g;
    const a = h * Math.PI / 12, sa = Math.sin(a), ca = Math.cos(a);
    // point at distance u along the hand and v across it
    const p = (u, v) => f(C + u * sa + v * ca) + ',' + f(C - u * ca + v * sa);
    const L = R - 20;
    return '<g class="pko-hand">'
      + `<polygon points="${p(-14, 0)} ${p(0, 3.2)} ${p(L - 30, 2)} ${p(L - 22, 0)} ${p(L - 30, -2)} ${p(0, -3.2)}"/>`
      + `<polygon points="${p(L - 26, 0)} ${p(L - 13, 6)} ${p(L, 0)} ${p(L - 13, -6)}"/>`
      + `<polygon points="${star(C, C, 13, h * 15, f)}"/><circle class="pko-hub-eye" cx="${C}" cy="${C}" r="3.6"/></g>`;
  }

  window.PrayerClockOrnaments = { under, over, hand };
})();
