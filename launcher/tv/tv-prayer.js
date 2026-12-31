// ------------------------------------------------------------------
// The prayer line on Live TV: the next prayer at the mosque the channel shows (Makkah for Holy Quran TV,
// Madinah for Sunnah TV; `city` in tv-core.js), not at the tablet's own city, so the city is always named.
// From Suhail's broadcast overlay (github.com/suhail-netizen/QS_Widget, horizontal strip version). In turn,
// 10 seconds each: the time left to the next athan, and the athan's clock time. For 30 minutes from each
// athan it shows only that prayer's name. (The overlay's badge beside the channel's clock is not used:
// on Holy Quran TV it covers the surah's name.)
// It sits on the player just below the picture; in full screen, in the black band below the picture, or at the
// top of the picture on screens too wide to have one (tv.css), so it never covers the channel's captions.
// Times: ../prayer/prayer-core.js, always Umm al-Qura, calculated on the device (no internet). The 12/24-hour
// clock and the Hijri day adjustment (Isha is later in Ramadan) follow the user's Prayer settings.
// Used by tv.js: TVPrayer.show(channel), TVPrayer.hide().
// ------------------------------------------------------------------
(function () {
  const P = window.Prayer;
  const SCENE_MS = 10000;
  const PRAYER_MS = 30 * 60000;
  let lang = 'ar';
  try { if (localStorage.getItem('app.lang') === 'en') lang = 'en'; } catch (e) { /* ignore */ }

  const T = {
    ar: { left: (p) => `متبقي من الوقت لأذان ${p}`, at: (p) => `وقت أذان ${p}`, now: (p) => `وقت صلاة ${p}` },
    en: { left: (p) => `Time left to ${p} athan`, at: (p) => `${p} athan`, now: (p) => `Time for ${p} prayer` },
  }[lang];

  // What the line says at a moment: { city, text, time } (time is '' while a prayer's 30 minutes run).
  function line(city, at = new Date()) {
    const s = { ...P.getSettings(), city, lat: null, lng: null, tz: null, method: 'UmmAlQura', asr: 'shafi', hijri: 'islamic-umalqura' };
    const n = P.now(s, at);
    const place = n.loc.name[lang];
    if (n.current && at - n.times[n.current] < PRAYER_MS) return { city: place, text: T.now(P.prayerName(n.current, lang, n.today)), time: '' };
    const name = P.prayerName(n.next, lang, n.listDay);
    if (Math.floor(at / SCENE_MS) % 2 === 0) return { city: place, text: T.left(name), time: P.formatLeft(n.msLeft, lang) };
    return { city: place, text: T.at(name), time: P.formatTime(n.nextTime, lang, s) };
  }

  const boxes = [...document.querySelectorAll('.tv-prayer')];   // below the picture, and in full screen
  boxes.forEach((b) => { b.innerHTML = '<span class="tp-city"></span><span class="tp-text"></span><bdi class="tp-time"></bdi>'; });
  let timer = null;
  let last = '';

  function render(city) {
    const l = line(city);
    const key = `${l.city}|${l.text}|${l.time}`;
    if (key === last) return;
    last = key;
    boxes.forEach((b) => {
      b.querySelector('.tp-city').textContent = l.city;
      b.querySelector('.tp-text').textContent = l.text;
      b.querySelector('.tp-time').textContent = l.time;
      b.hidden = false;
    });
  }
  function hide() {
    clearInterval(timer);
    timer = null;
    last = '';
    boxes.forEach((b) => { b.hidden = true; });
  }
  function show(channel) {
    hide();
    if (!P || !channel || !channel.city) return;
    render(channel.city);
    timer = setInterval(() => render(channel.city), 1000);
  }

  window.TVPrayer = { show, hide, line };
})();
