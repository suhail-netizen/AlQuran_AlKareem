// ------------------------------------------------------------------
// Ornamental dials for the prayer clock (prayer-clock.js), all drawn here in the Waqf Mutasami identity:
// brand gold, green, red, blue and cream, and the 8-point star of the brand pattern. No outside artwork.
//   star   - gold bezel set with 24 small 8-point stars (big ones every 3 hours), a faint star rosette in the centre
//   band   - the brand band (green, red and blue bars on gold with cream diamonds) bent into the rim
//   shamsa - a 24-lobed medallion edge, as on illuminated Mushaf pages, with fine gold rays and a petal rosette
// under() is drawn before the prayer slices, over() after them (it replaces the time marks), hand() last.
// Styles: prayer-clock.css (.pko-*). Loaded before prayer-clock.js; without it the plain dial is drawn.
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
  // Diamond (square on its point) at x,y, half-diagonal r, turned to face the centre along hour h
  function diamond(x, y, r, h, f, w) {
    const a = h * Math.PI / 12, ca = Math.cos(a), sa = Math.sin(a), k = w || 1;
    const p = (u, v) => f(x + u * sa + v * ca) + ',' + f(y - u * ca + v * sa);
    return [p(r, 0), p(0, r * k), p(-r, 0), p(0, -r * k)].join(' ');
  }
  // Ring segment between radii r1 and r2, from hour h1 to h2 (clockwise)
  function ring(g, r1, r2, h1, h2) {
    const { pt, f } = g, big = (h2 - h1) > 12 ? 1 : 0;
    const [a, b] = pt(h1, r2), [c, d] = pt(h2, r2), [e, k] = pt(h2, r1), [m, n] = pt(h1, r1);
    return `M${f(a)},${f(b)} A${r2},${r2} 0 ${big} 1 ${f(c)},${f(d)} L${f(e)},${f(k)} A${r1},${r1} 0 ${big} 0 ${f(m)},${f(n)} Z`;
  }
  // 24 lobes bulging outwards between the hours; the points between lobes sit on the hours
  function lobes(g, r, rl) {
    const { pt, f } = g;
    let d = '';
    for (let h = 0; h < 24; h++) {
      const [x1, y1] = pt(h, r), [x2, y2] = pt(h + 1, r);
      d += (h ? '' : `M${f(x1)},${f(y1)} `) + `A${rl},${rl} 0 0 1 ${f(x2)},${f(y2)} `;
    }
    return d + 'Z';
  }
  // Big faint 8-point star interlace in the centre (star inside star, with a ring)
  function rosette(g, r) {
    const { C, f } = g;
    return `<g class="pko-rosette"><polygon points="${star(C, C, r, 0, f)}"/><polygon points="${star(C, C, r * 0.62, 22.5, f)}"/>`
      + `<circle cx="${C}" cy="${C}" r="${f(r * 0.765)}"/><circle cx="${C}" cy="${C}" r="${f(r * 1.08)}"/></g>`;
  }

  function under(style, g) {
    const { C, R, f } = g;
    let s = `<circle class="pko-face" cx="${C}" cy="${C}" r="${R}"/>`;
    if (style === 'star') s += rosette(g, R * 0.56);
    if (style === 'band') s += rosette(g, R * 0.5);
    if (style === 'shamsa') {
      s = `<path class="pko-face" d="${lobes(g, R + 1, 27)}"/>`;
      // 12 pointed petals around the centre
      let pet = '';
      for (let i = 0; i < 12; i++) {
        const h = i * 2, [x1, y1] = g.pt(h, 14), [x2, y2] = g.pt(h, R * 0.55), [cx1, cy1] = g.pt(h - 0.9, R * 0.3), [cx2, cy2] = g.pt(h + 0.9, R * 0.3);
        pet += `<path d="M${f(x1)},${f(y1)} Q${f(cx1)},${f(cy1)} ${f(x2)},${f(y2)} Q${f(cx2)},${f(cy2)} ${f(x1)},${f(y1)} Z"/>`;
      }
      s += `<g class="pko-rosette">${pet}<circle cx="${C}" cy="${C}" r="${f(R * 0.62)}"/><circle cx="${C}" cy="${C}" r="${f(R - 24)}" stroke-dasharray="1.5 5"/></g>`;
    }
    return s;
  }

  function over(style, g) {
    const { C, R, pt, f } = g;
    let s = '';
    if (style === 'star') {
      s += `<path class="pko-bezel" d="${ring(g, R, R + 20, 0, 12)}"/><path class="pko-bezel" d="${ring(g, R, R + 20, 12, 24)}"/>`;
      s += `<circle class="pko-gold-line" cx="${C}" cy="${C}" r="${R}" stroke-width="2.2"/>`;
      s += `<circle class="pko-gold-line" cx="${C}" cy="${C}" r="${R + 20}" stroke-width="1.4"/>`;
      s += `<circle class="pko-gold-line thin" cx="${C}" cy="${C}" r="${R + 3.5}" stroke-width="0.8"/>`;
      for (let q = 0; q < 96; q++) {
        const h = q / 4, [x, y] = pt(h, R + 11.5);
        // big stars every 3 hours take turns in three hues (pko-s0..2), so a theme can colour them
        if (q % 12 === 0) s += `<polygon class="pko-bigstar pko-s${(q / 12) % 3}" points="${star(x, y, 8, h * 15, f)}"/>`;
        else if (q % 4 === 0) s += `<polygon class="pko-smallstar" stroke-width="1.1" points="${star(x, y, 4.6, h * 15, f)}"/>`;
        else s += `<circle class="pko-dot${q % 2 ? ' dim' : ''}" cx="${f(x)}" cy="${f(y)}" r="${q % 2 ? 1 : 1.6}"/>`;
      }
    }
    if (style === 'band') {
      const r1 = R, r2 = R + 20;
      s += `<path class="pko-gold" d="${ring(g, r1, r2, 0, 12)}"/><path class="pko-gold" d="${ring(g, r1, r2, 12, 24)}"/>`;
      const cols = ['pko-green', 'pko-red', 'pko-blue'];
      for (let h = 0; h < 24; h++) s += `<path class="${cols[h % 3]}" d="${ring(g, r1 + 4.5, r2 - 4.5, h + 0.16, h + 0.84)}"/>`;
      for (let h = 0; h < 24; h++) {
        const [x, y] = pt(h, R + 10), big = h % 3 === 0;
        s += `<polygon class="pko-cream${big ? ' big' : ''}" points="${diamond(x, y, big ? 10 : 6.5, h, f)}"/>`;
      }
      // quarter-hour dots just inside the rim
      for (let q = 0; q < 96; q++) if (q % 4) { const [x, y] = pt(q / 4, R - 5); s += `<circle class="pko-gold dim" cx="${f(x)}" cy="${f(y)}" r="1.1"/>`; }
    }
    if (style === 'shamsa') {
      s += `<path class="pko-gold-line" stroke-width="2" d="${lobes(g, R + 1, 27)}"/>`;
      s += `<circle class="pko-gold-line thin" cx="${C}" cy="${C}" r="${R - 3}" stroke-width="0.9"/>`;
      for (let q = 0; q < 96; q++) {
        const h = q / 4;
        if (q % 4) { const [x1, y1] = pt(h, R + 9), [x2, y2] = pt(h, R + 13); s += `<line class="pko-ray" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`; continue; }
        // a little spear-head on each hour point, larger every 3 hours
        const big = h % 3 === 0, [x0, y0] = pt(h, R + 1), [xt, yt] = pt(h, R + (big ? 22 : 15));
        const [xm, ym] = pt(h, R + (big ? 11 : 8));
        s += `<line class="pko-ray strong" x1="${f(x0)}" y1="${f(y0)}" x2="${f(xt)}" y2="${f(yt)}"/>`;
        s += `<polygon class="pko-gold" points="${diamond(xm, ym, big ? 5.5 : 3.6, h, f, 0.55)}"/>`;
      }
    }
    return s;
  }

  function hand(style, g, h) {
    const { C, R, pt, f } = g;
    const a = h * Math.PI / 12, sa = Math.sin(a), ca = Math.cos(a);
    // point at distance u along the hand and v across it
    const p = (u, v) => f(C + u * sa + v * ca) + ',' + f(C - u * ca + v * sa);
    const L = R - 20;
    let s = '<g class="pko-hand">';
    if (style === 'star') {
      s += `<polygon points="${p(-14, 0)} ${p(0, 3.2)} ${p(L - 30, 2)} ${p(L - 22, 0)} ${p(L - 30, -2)} ${p(0, -3.2)}"/>`;
      s += `<polygon points="${p(L - 26, 0)} ${p(L - 13, 6)} ${p(L, 0)} ${p(L - 13, -6)}"/>`;
      s += `<polygon points="${star(C, C, 13, h * 15, f)}"/><circle class="pko-hub-eye" cx="${C}" cy="${C}" r="3.6"/>`;
    } else if (style === 'band') {
      s += `<polygon points="${p(-12, 0)} ${p(0, 2.6)} ${p(L - 14, 1.6)} ${p(L - 14, -1.6)} ${p(0, -2.6)}"/>`;
      s += `<polygon class="pko-hand-tip" points="${diamond(...pt(h, L - 8), 8, h, f, 0.7)}"/>`;
      s += `<circle cx="${C}" cy="${C}" r="10"/><polygon class="pko-cream" points="${diamond(C, C, 6.5, h, f)}"/>`;
    } else {
      // a slim spear with a leaf-shaped head
      s += `<polygon points="${p(-16, 0)} ${p(0, 2.4)} ${p(L - 30, 1.4)} ${p(L - 30, -1.4)} ${p(0, -2.4)}"/>`;
      s += `<path d="M${p(L - 32, 0)} Q${p(L - 18, 7.5)} ${p(L, 0)} Q${p(L - 18, -7.5)} ${p(L - 32, 0)} Z"/>`;
      s += `<circle cx="${C}" cy="${C}" r="8"/><circle class="pko-hub-eye" cx="${C}" cy="${C}" r="3"/>`;
    }
    return s + '</g>';
  }

  window.PrayerClockOrnaments = { under, over, hand };
})();
