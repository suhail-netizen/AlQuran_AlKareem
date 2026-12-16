// ------------------------------------------------------------------
// Qibla page of the Prayer times app (the third view, after Today and Month; opens directly at prayer/#qibla).
//
// 1. Always: the Qibla angle from true north for the prayer city (adhan-js Qibla()), and the distance to Makkah.
//    Works offline.
// 2. Sun and moon guide, for tablets without a compass (the Redmi Pad 2 has none): where the sun, or the moon
//    at night, is in the sky right now (Astronomy Engine, bundled in calendar/vendor), and how many degrees
//    the Qibla is to its right or left. The dial shows both, so the user can also turn the tablet until the
//    sun symbol points at the sun.
// 3. The yearly days when the sun is directly over the Kaaba (and over the point opposite it), worked out for
//    the current year, shown only when the sun is up at the user's place at that moment.
// 4. Live compass only when the device really has one: 'deviceorientationabsolute' (Chrome, Android WebView)
//    or webkitCompassHeading (iPhone/iPad). A small line at the bottom says what was detected.
// ------------------------------------------------------------------
(function () {
  const P = window.Prayer;
  const A = window.Astronomy;
  const KAABA = { lat: 21.422487, lng: 39.826206 };
  const R = Math.PI / 180;
  const norm = (d) => ((d % 360) + 360) % 360;
  const signed = (d) => { d = norm(d); return d > 180 ? d - 360 : d; };   // -180..180, positive = clockwise = to the right
  const $ = (id) => document.getElementById(id);

  const T = {
    ar: {
      fromNorth: 'من الشمال الجغرافي، باتجاه عقارب الساعة', toMakkah: (km) => `${km} كم إلى مكة المكرمة`,
      dirs: ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'],
      towards: (d) => `نحو ${d}`,
      sun: 'الشمس', moon: 'القمر', north: 'ش', east: 'ق', south: 'ج', west: 'غ', qibla: 'القبلة',
      guideHead: 'اعرف القبلة بالشمس والقمر', liveHead: 'البوصلة تعمل',
      toward: (b) => `القبلة باتجاه ${b} تمامًا تقريبًا. قف مواجهًا ${b}.`,
      away: (b) => `القبلة عكس اتجاه ${b} تمامًا تقريبًا. اجعل ${b} خلفك، فظلّك يشير إلى القبلة.`,
      face: (b, n, side) => `القبلة على ${side === 'r' ? 'يمين' : 'يسار'} ${b} بمقدار ${n}°. قف مواجهًا ${b}، ثم استدر ${n}° إلى ${side === 'r' ? 'اليمين' : 'اليسار'}.`,
      back: (b, n, side) => `اجعل ${b} خلفك (فتواجه ظلّك)، ثم استدر ${n}° إلى ${side === 'r' ? 'اليمين' : 'اليسار'}.`,
      turnTablet: (b) => `أو ضع الجهاز مسطحًا وأدِره حتى يشير رمز ${b} إلى ${b} في السماء، فيشير السهم الأخضر إلى القبلة.`,
      high: (b) => `${b} عالية جدًا في السماء الآن، فاتجاهها غير دقيق. انتظر قليلًا أو استعمل الزاوية.`,
      highMoon: 'القمر عالٍ جدًا في السماء الآن، فاتجاهه غير دقيق. استعمل الزاوية.',
      thin: 'الهلال رفيع وقد يصعب رؤيته.',
      none: 'الشمس والقمر تحت الأفق الآن.',
      nextRise: (b, t) => `${b === 'الشمس' ? 'تطلع' : 'يطلع'} ${b} الساعة ${t}.`,
      noneHow: (deg) => `اعرف الشمال (مثلًا بنجم القطب أو ببوصلة الجوال)، ثم استدر ${deg}° باتجاه عقارب الساعة.`,
      skyNow: (b, az, alt) => `${b} الآن: الاتجاه ${az}° من الشمال، الارتفاع ${alt}° فوق الأفق.`,
      tipHead: 'تعامد الشمس على الكعبة',
      tipOver: (d, t, mk) => `${d} الساعة ${t}${mk}: تكون الشمس فوق الكعبة تمامًا. من يرى الشمس في تلك اللحظة يستقبلها فيكون مستقبلًا القبلة.`,
      tipAnti: (d, t, mk) => `${d} الساعة ${t}${mk}: تكون الشمس فوق النقطة المقابلة للكعبة من الأرض. اجعل الشمس خلفك فيشير ظلّك إلى القبلة.`,
      mk: (t) => ` (${t} بتوقيت مكة)`,
      tipNone: 'لا تُرى الشمس في مدينتك في لحظات التعامد هذا العام.',
      tipNote: 'محسوبة فلكيًا لهذا العام. في هذه اللحظة فقط تكون الشمس في اتجاه القبلة من كل مكان تُرى فيه.',
      turn: (n, side) => `استدر ${n}° إلى ${side === 'r' ? 'اليمين' : 'اليسار'}`,
      aligned: 'أنت مستقبل القبلة',
      calib: 'إن تذبذب الاتجاه فحرّك الجهاز على شكل الرقم 8 عدة مرات، وأبعده عن المعادن والمغانط (ومنها غطاء الجهاز المغناطيسي).',
      useCompass: 'تشغيل البوصلة',
      diag: 'فحص البوصلة: ',
      dChecking: 'جارٍ الفحص…',
      dLive: (src) => `توجد بوصلة وتعمل (${src}).`,
      dNone: 'لا توجد بوصلة في هذا الجهاز (لم تصل قراءات اتجاه مطلقة خلال 4 ثوانٍ). استعمل الشمس أو القمر أو الزاوية.',
      dNeedTap: 'يحتاج هذا الجهاز إذنًا: اضغط «تشغيل البوصلة».',
      dDenied: 'رُفض إذن البوصلة.',
      dInsecure: 'الصفحة ليست آمنة (https)، فالمتصفح يمنع البوصلة.',
    },
    en: {
      fromNorth: 'from true north, clockwise', toMakkah: (km) => `${km} km to Makkah`,
      dirs: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
      towards: (d) => `towards the ${d}`,
      sun: 'the sun', moon: 'the moon', north: 'N', east: 'E', south: 'S', west: 'W', qibla: 'Qibla',
      guideHead: 'Find the Qibla with the sun and moon', liveHead: 'Compass is working',
      toward: (b) => `The Qibla is almost exactly towards ${b}. Stand facing ${b}.`,
      away: (b) => `The Qibla is almost exactly away from ${b}. Put ${b} behind you: your shadow points to the Qibla.`,
      face: (b, n, side) => `The Qibla is ${n}° to the ${side === 'r' ? 'right' : 'left'} of ${b}. Stand facing ${b}, then turn ${n}° to the ${side === 'r' ? 'right' : 'left'}.`,
      back: (b, n, side) => `Put ${b} behind you (so you face your shadow), then turn ${n}° to the ${side === 'r' ? 'right' : 'left'}.`,
      turnTablet: (b) => `Or lay the tablet flat and turn it until the ${b === 'the sun' ? 'sun' : 'moon'} symbol points at ${b} in the sky. The green arrow then points to the Qibla.`,
      high: () => 'The sun is very high in the sky now, so its direction is not reliable. Wait a little or use the angle.',
      highMoon: 'The moon is very high in the sky now, so its direction is not reliable. Use the angle.',
      thin: 'The crescent is thin and may be hard to see.',
      none: 'The sun and the moon are both below the horizon now.',
      nextRise: (b, t) => `${b[0].toUpperCase() + b.slice(1)} rises at ${t}.`,
      noneHow: (deg) => `Find north (for example from the Pole Star or a phone compass), then turn ${deg}° clockwise.`,
      skyNow: (b, az, alt) => `${b[0].toUpperCase() + b.slice(1)} now: ${az}° from north, ${alt}° above the horizon.`,
      tipHead: 'The sun over the Kaaba',
      tipOver: (d, t, mk) => `${d} at ${t}${mk}: the sun is directly above the Kaaba. Anyone who can see the sun at that moment faces the Qibla by facing the sun.`,
      tipAnti: (d, t, mk) => `${d} at ${t}${mk}: the sun is directly above the point on Earth opposite the Kaaba. Put the sun behind you: your shadow points to the Qibla.`,
      mk: (t) => ` (${t} Makkah time)`,
      tipNone: 'The sun is not visible from your city at these moments this year.',
      tipNote: 'Calculated for this year. Only at these moments is the sun in the Qibla direction from everywhere it can be seen.',
      turn: (n, side) => `Turn ${n}° to the ${side === 'r' ? 'right' : 'left'}`,
      aligned: 'You are facing the Qibla',
      calib: 'If the direction jumps, move the tablet in a figure 8 a few times, and keep it away from metal and magnets (including a magnetic cover).',
      useCompass: 'Use the compass',
      diag: 'Compass check: ',
      dChecking: 'checking…',
      dLive: (src) => `compass found and working (${src}).`,
      dNone: 'this device has no compass (no absolute orientation readings in 4 s). Use the sun, the moon or the angle.',
      dNeedTap: 'this device asks for permission: tap "Use the compass".',
      dDenied: 'permission for the compass was refused.',
      dInsecure: 'the page is not secure (https), so the browser blocks the compass.',
    },
  };

  // ---- Geometry ----
  function bearing(loc) {
    if (window.adhan && adhan.Qibla) return norm(adhan.Qibla(new adhan.Coordinates(loc.lat, loc.lng)));
    const p1 = loc.lat * R, p2 = KAABA.lat * R, dl = (KAABA.lng - loc.lng) * R;
    return norm(Math.atan2(Math.sin(dl), Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl)) / R);
  }
  function distanceKm(loc) {
    const dp = (KAABA.lat - loc.lat) * R, dl = (KAABA.lng - loc.lng) * R;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(loc.lat * R) * Math.cos(KAABA.lat * R) * Math.sin(dl / 2) ** 2;
    return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
  }
  // Where a body is in the sky: { az (from north, clockwise), alt (degrees above the horizon, with refraction) }.
  function sky(body, loc, at) {
    const obs = new A.Observer(loc.lat, loc.lng, 0);
    const eq = A.Equator(body, at, obs, true, true);
    const h = A.Horizon(at, obs, eq.ra, eq.dec, 'normal');
    return { az: h.azimuth, alt: h.altitude };
  }
  function nextRise(body, loc, at) {
    try { const t = A.SearchRiseSet(body, new A.Observer(loc.lat, loc.lng, 0), +1, at, 2); return t ? t.date : null; } catch (e) { return null; }
  }

  // The moments each year when the sun is overhead at the Kaaba (late May, mid July) or at its antipode
  // (late November, mid January): the day the sun's declination crosses the Kaaba's latitude, at the
  // Kaaba's (or antipode's) solar noon. Checked against published dates: 28 May 09:18 UTC and 15 July 09:27 UTC (2026).
  const sunDec = (t) => A.Equator('Sun', t, new A.Observer(0, 0, 0), true, true).dec;
  const yearCache = {};
  function overheadEvents(year) {
    if (yearCache[year]) return yearCache[year];
    const out = [];
    for (const [lat, lng, kind] of [[KAABA.lat, KAABA.lng, 'over'], [-KAABA.lat, KAABA.lng - 180, 'anti']]) {
      const obs = new A.Observer(lat, lng, 0);
      let t = A.MakeTime(new Date(Date.UTC(year, 0, 1))), prev = sunDec(t) - lat;
      for (let d = 0; d < 366; d++) {
        const t2 = t.AddDays(1), v = sunDec(t2) - lat;
        if (Math.sign(v) !== Math.sign(prev)) {
          let a = t, b = t2, fa = prev;
          for (let i = 0; i < 30; i++) {
            const m = a.AddDays((b.ut - a.ut) / 2), fm = sunDec(m) - lat;
            if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
          }
          const noon = A.SearchHourAngle('Sun', obs, 0, a.AddDays(-0.5));
          if (noon) out.push({ kind, at: new Date(Math.round(noon.time.date / 60000) * 60000) });   // to the nearest minute
        }
        t = t2; prev = v;
      }
    }
    out.sort((x, y) => x.at - y.at);
    return (yearCache[year] = out);
  }

  // ---- Compass (only when the device has a real one) ----
  const compass = { state: 'checking', heading: null, src: '', abs: 0, rel: 0, relNull: 0 };
  let onChange = () => {};
  function screenAngle() {
    if (screen.orientation && typeof screen.orientation.angle === 'number') return screen.orientation.angle;
    return typeof window.orientation === 'number' ? window.orientation : 0;
  }
  function setHeading(h, src) {
    h = norm(h + screenAngle());
    // Smooth out jitter: move a third of the way each reading, the short way round.
    compass.heading = compass.heading === null ? h : norm(compass.heading + signed(h - compass.heading) / 3);
    compass.src = src;
    if (compass.state !== 'live') { compass.state = 'live'; }
    onChange();
  }
  function onAbsolute(e) {
    if (e.alpha === null || e.alpha === undefined) return;
    compass.abs++;
    setHeading(360 - e.alpha, 'deviceorientationabsolute');
  }
  function onRelative(e) {
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) {
      compass.rel++;
      setHeading(e.webkitCompassHeading, 'webkitCompassHeading');
    } else if (e.absolute === true && e.alpha !== null) {
      compass.rel++;
      if (!compass.abs) setHeading(360 - e.alpha, 'deviceorientation (absolute)');
    } else if (e.alpha === null) compass.relNull++;
    else compass.rel++;                                   // relative only: no use for finding north
  }
  function listen() {
    if (listening) { setTimeout(() => { if (compass.state === 'checking') { compass.state = 'none'; onChange(); } }, 4000); return; }
    listening = true;
    if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', onAbsolute);
    window.addEventListener('deviceorientation', onRelative);
    setTimeout(() => { if (compass.state === 'checking') { compass.state = needsPermission ? 'needtap' : 'none'; onChange(); } }, 4000);
  }
  let started = false, needsPermission = false, listening = false;
  function startCompass() {
    if (started) return;
    started = true;
    if (!window.isSecureContext) { compass.state = 'insecure'; return; }
    if (!('DeviceOrientationEvent' in window)) { compass.state = 'none'; return; }
    // iPhone/iPad send nothing until the user allows it with a tap; other browsers may have the same call
    // but send readings anyway (Chrome), so listen first and offer the button only on Safari when nothing arrives.
    needsPermission = typeof DeviceOrientationEvent.requestPermission === 'function' && !('ondeviceorientationabsolute' in window);
    listen();
  }
  function askPermission() {
    DeviceOrientationEvent.requestPermission().then((r) => {
      if (r === 'granted') { compass.state = 'checking'; needsPermission = false; listen(); } else compass.state = 'denied';
      onChange();
    }).catch(() => { compass.state = 'denied'; onChange(); });
  }

  // ---- Drawing ----
  const SVGNS = 'http://www.w3.org/2000/svg';
  const pt = (az, r) => [Math.sin(az * R) * r, -Math.cos(az * R) * r];
  function el(name, attrs, parent) {
    const e = document.createElementNS(SVGNS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function arcPath(a1, a2, r) {
    const d = signed(a2 - a1);
    const [x1, y1] = pt(a1, r), [x2, y2] = pt(a1 + d, r);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }
  // The dial: a compass rose with north at the top (turned to the real north when a compass works),
  // the Qibla arrow with the Kaaba at its tip, and the sun or moon on the rim with the angle between them.
  function drawDial(svg, t, q, body, heading) {
    svg.replaceChildren();
    el('circle', { r: 104, class: 'q-face' }, svg);
    const rose = el('g', { transform: heading === null ? '' : `rotate(${(-heading).toFixed(1)})` }, svg);
    for (let a = 0; a < 360; a += 5) {
      const long = a % 30 === 0;
      const [x1, y1] = pt(a, 100), [x2, y2] = pt(a, long ? 90 : a % 10 === 0 ? 94 : 97);
      el('line', { x1, y1, x2, y2, class: long ? 'q-tick q-tick-l' : 'q-tick' }, rose);
    }
    [[0, t.north], [90, t.east], [180, t.south], [270, t.west]].forEach(([a, s]) => {
      const [x, y] = pt(a, 78);
      // Letters stay upright on the screen, also when a live compass turns the rose.
      const txt = el('text', { x, y, class: a === 0 ? 'q-card q-n' : 'q-card', 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: heading === null ? '' : `rotate(${heading.toFixed(1)} ${x} ${y})` }, rose);
      txt.textContent = s;
    });
    if (body) {
      const gap = Math.abs(signed(q - body.az));
      if (gap >= 15) {                                 // too close together to label
        el('path', { d: arcPath(body.az, q, 60), class: 'q-arc' }, rose);
        const [lx, ly] = pt(body.az + signed(q - body.az) / 2, 46);
        const lab = el('text', { x: lx, y: ly, class: 'q-arc-lab', 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: heading === null ? '' : `rotate(${heading.toFixed(1)} ${lx} ${ly})` }, rose);
        lab.textContent = `${Math.round(gap)}°`;
      }
      const [bx, by] = pt(body.az, 100);
      el('line', { x1: 0, y1: 0, x2: bx * 0.86, y2: by * 0.86, class: 'q-body-ray' }, rose);
      const g = el('g', { transform: `translate(${bx.toFixed(2)} ${by.toFixed(2)})`, class: `q-body q-${body.name}` }, rose);
      if (body.name === 'sun') {
        for (let a = 0; a < 360; a += 45) { const [x1, y1] = pt(a, 10), [x2, y2] = pt(a, 15); el('line', { x1, y1, x2, y2 }, g); }
        el('circle', { r: 7.5 }, g);
      } else {
        el('circle', { r: 10, class: 'q-moon-disc' }, g);
        el('path', { d: 'M2 -9.8 A10 10 0 1 0 2 9.8 A7.5 10 0 1 1 2 -9.8 Z', class: 'q-moon-lit' }, g);
      }
    }
    // Qibla arrow from the centre to the Kaaba
    const [qx, qy] = pt(q, 70);
    el('line', { x1: 0, y1: 0, x2: qx, y2: qy, class: 'q-arrow' }, rose);
    const [hx, hy] = pt(q, 58), [l1x, l1y] = pt(q - 7, 52), [l2x, l2y] = pt(q + 7, 52);
    el('path', { d: `M${pt(q, 66).join(' ')} L${l1x} ${l1y} L${hx} ${hy} L${l2x} ${l2y} Z`, class: 'q-head' }, rose);
    const [kx, ky] = pt(q, 82);
    const k = el('g', { transform: `translate(${kx.toFixed(2)} ${ky.toFixed(2)}) rotate(${q.toFixed(1)})` }, rose);
    el('rect', { x: -7, y: -7, width: 14, height: 14, rx: 1.5, class: 'q-kaaba' }, k);
    el('rect', { x: -7, y: -3.5, width: 14, height: 2.6, class: 'q-kaaba-band' }, k);
    el('circle', { r: 4, class: 'q-hub' }, svg);
    // With a live compass: a fixed mark at the top shows which way the tablet points.
    if (heading !== null) el('path', { d: 'M0 -112 L-7 -124 L7 -124 Z', class: 'q-lubber' }, svg);
  }

  // ---- Page ----
  function render(lang) {
    const t = T[lang];
    const s = P.getSettings();
    const loc = P.location(s);
    const at = new Date();
    const q = bearing(loc);
    const qr = Math.round(q);
    $('q-deg').textContent = `${q.toFixed(1)}°`;
    $('q-dir').textContent = `${t.fromNorth} · ${t.towards(t.dirs[Math.round(q / 45) % 8])}`;
    $('q-km').textContent = t.toMakkah(Math.round(distanceKm(loc)).toLocaleString('en-US'));

    // Sun by day, the moon when the sun is down and the moon is up.
    let body = null;
    const guide = [];
    const live = compass.state === 'live' && compass.heading !== null;
    if (A) {
      const sun = sky('Sun', loc, at), moon = sky('Moon', loc, at);
      if (sun.alt > 0) body = { name: 'sun', ...sun };
      else if (moon.alt > 0) body = { name: 'moon', ...moon };
      if (body) {
        const b = body.name === 'sun' ? t.sun : t.moon;
        const d = signed(q - body.az), n = Math.round(Math.abs(d));
        if (body.alt > 70) guide.push(body.name === 'sun' ? t.high(b) : t.highMoon);
        else if (n <= 2) guide.push(t.toward(b));
        else if (n >= 178) guide.push(t.away(b));
        else {
          guide.push(t.face(b, n, d > 0 ? 'r' : 'l'));
          if (n > 90) { const d2 = signed(q - body.az - 180); guide.push(t.back(b, Math.round(Math.abs(d2)), d2 > 0 ? 'r' : 'l')); }
          if (!live) guide.push(t.turnTablet(b));
        }
        if (body.name === 'moon' && A.Illumination('Moon', at).phase_fraction < 0.08) guide.push(t.thin);
        guide.push(t.skyNow(b, Math.round(body.az), Math.round(body.alt)));
      } else {
        guide.push(t.none);
        const rs = [['sun', nextRise('Sun', loc, at)], ['moon', nextRise('Moon', loc, at)]].filter((x) => x[1]).sort((x, y) => x[1] - y[1]);
        if (rs[0]) guide.push(t.nextRise(rs[0][0] === 'sun' ? t.sun : t.moon, P.formatTime(rs[0][1], lang, s)));
        guide.push(t.noneHow(qr));
      }
    }
    $('q-guide-head').textContent = live ? t.liveHead : t.guideHead;
    const gl = $('q-guide');
    gl.replaceChildren(...guide.map((g) => Object.assign(document.createElement('p'), { textContent: g })));

    // Live compass: turn hint, and "facing the Qibla" when within 5 degrees.
    const turn = $('q-turn');
    if (live) {
      const d = signed(q - compass.heading), n = Math.round(Math.abs(d));
      turn.hidden = false;
      turn.textContent = n <= 5 ? t.aligned : t.turn(n, d > 0 ? 'r' : 'l');
      turn.classList.toggle('ok', n <= 5);
      $('q-calib').hidden = false;
      $('q-calib').textContent = t.calib;
    } else { turn.hidden = true; $('q-calib').hidden = true; }
    drawDial($('q-dial'), t, q, body, live ? compass.heading : null);

    // Sun over the Kaaba: this year's moments still ahead (and next year's), visible from here.
    const year = new Date().getUTCFullYear();
    const tips = A ? [...overheadEvents(year), ...overheadEvents(year + 1)]
      .filter((e) => e.at > new Date(at.getTime() - 3600000) && sky('Sun', loc, e.at).alt > 3).slice(0, 2) : [];
    const mkFmt = (d) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { timeZone: 'Asia/Riyadh', hour: s.clock === '24' ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: s.clock === '24' ? 'h23' : 'h12' }).format(d);
    const tl = $('q-tips');
    tl.replaceChildren(...(tips.length ? tips : [null]).map((e) => {
      const li = document.createElement('li');
      if (!e) { li.textContent = t.tipNone; return li; }
      const day = P.gregText(e.at, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, s);
      const mk = loc.tz === 'Asia/Riyadh' ? '' : t.mk(mkFmt(e.at));
      li.textContent = (e.kind === 'over' ? t.tipOver : t.tipAnti)(day, P.formatTime(e.at, lang, s), mk);
      return li;
    }));
    $('q-tip-head').textContent = t.tipHead;
    $('q-tip-note').textContent = t.tipNote;

    // Compass check line, so the tablet's owner can see whether a compass was found. The raw sensor
    // counts show only with ?debug=1 in the address (design review, Dec 16 2026).
    const extra = `deviceorientationabsolute: ${'ondeviceorientationabsolute' in window ? compass.abs : '–'}, deviceorientation: ${compass.rel}${compass.relNull ? ` (${compass.relNull} empty)` : ''}`;
    const st = { checking: t.dChecking, live: t.dLive(compass.src), none: t.dNone, needtap: t.dNeedTap, denied: t.dDenied, insecure: t.dInsecure }[compass.state];
    $('q-diag').replaceChildren(t.diag + st, ...(DEBUG ? [document.createElement('br'), Object.assign(document.createElement('span'), { dir: 'ltr', textContent: extra })] : []));
    $('q-perm').hidden = compass.state !== 'needtap';
    $('q-perm').textContent = t.useCompass;
  }

  const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
  let lastDraw = 0, timer = null, lang = 'ar';
  function show(l) {
    lang = l;
    startCompass();
    // Redraw at most a few times a second while the compass moves.
    let pending = null;
    onChange = () => {
      const now = Date.now();
      if (now - lastDraw > 120) { lastDraw = now; render(lang); }
      else if (!pending) pending = setTimeout(() => { pending = null; lastDraw = Date.now(); render(lang); }, 150);
    };
    render(lang);
    clearInterval(timer);
    timer = setInterval(() => render(lang), 20000);     // the sun and moon move about 0.25° a minute
  }
  function hide() { clearInterval(timer); onChange = () => {}; }
  window.Qibla = { show, hide, askPermission, bearing, distanceKm, overheadEvents, sky, compass };
})();
