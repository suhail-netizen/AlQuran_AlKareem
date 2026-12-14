// Radio app: live Quran radio, SBA's two channels first, then Oman, Jordan, Sharjah and Egypt.
// Stations are listed in radio-core.js. Streams marked hls: true (Jordan) play through hls.js (vendor/).
// Sources are named on the Credits and sources page (../credits/).
// Language and kiosk mode come from the start screen. Saved on the tablet (removed only by
// "Delete my data"): 'radio.last' (last station played) and 'radio.volume'.
(function () {
  const R = window.Radio;
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';
  // The old MP3Quran station list cache is no longer used.
  try { localStorage.removeItem('radio.list'); } catch (e) { /* ignore */ }

  const T = {
    ar: {
      title: 'الإذاعة', subtitle: 'إذاعات القرآن الكريم، بث مباشر', home: 'الرئيسية',
      play: 'تشغيل', stop: 'إيقاف', live: 'بث مباشر',
      ready: 'اضغط للتشغيل', connecting: 'جارٍ الاتصال…', playing: 'يُبث الآن',
      failed: 'تعذّر تشغيل البث الآن. أعد المحاولة بعد قليل.',
      offline: 'لا يوجد اتصال بالإنترنت. الإذاعة تحتاج إلى الإنترنت، وستعمل عند عودة الاتصال.',
      volume: 'مستوى الصوت',
    },
    en: {
      title: 'Radio', subtitle: 'Live Quran radio', home: 'Home',
      play: 'Play', stop: 'Stop', live: 'Live',
      ready: 'Tap to play', connecting: 'Connecting…', playing: 'Playing now',
      failed: 'The broadcast could not start right now. Please try again shortly.',
      offline: 'No internet connection. The radio needs the internet and will work again once online.',
      volume: 'Volume',
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  const audio = $('audio');
  let current = R.find(R.lastKey()) || R.STATIONS[0];
  let state = 'ready';            // ready | connecting | playing | failed
  let wantPlay = false;           // the user pressed play (carry on when the connection comes back)
  let tries = 0;                  // each play() is a try; late errors from an older try are ignored

  // ---- Cards ----
  const ICON_PLAY = '<svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const ICON_STOP = '<svg class="i-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/></svg>';
  const cards = R.STATIONS.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card station';
    b.dataset.key = s.key;
    b.innerHTML = `<span class="play">${ICON_PLAY}${ICON_STOP}<span class="spinner" aria-hidden="true"></span></span>
      <span class="st-text"><span class="st-name"></span><span class="st-sub"></span><span class="st-state"></span></span>
      <span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>`;
    b.querySelector('.st-name').textContent = R.name(s, lang);
    b.querySelector('.st-sub').textContent = `${R.place(s, lang)} · ${T.live}`;
    b.addEventListener('click', () => choose(s));
    $('stations').appendChild(b);
    return b;
  });

  function render() {
    const off = !navigator.onLine;
    cards.forEach((b) => {
      const on = b.dataset.key === current.key;
      const st = on ? state : 'ready';
      b.dataset.state = st;
      b.classList.toggle('current', on);
      const text = off && st !== 'playing' ? '' : on || st !== 'ready' ? { ready: T.ready, connecting: T.connecting, playing: T.playing, failed: T.failed }[st] : T.ready;
      b.querySelector('.st-state').textContent = text;
      b.setAttribute('aria-pressed', st === 'playing' || st === 'connecting' ? 'true' : 'false');
      b.setAttribute('aria-label', `${st === 'playing' || st === 'connecting' ? T.stop : T.play}: ${R.name(R.find(b.dataset.key), lang)}`);
      b.disabled = off && st !== 'playing' && st !== 'connecting';
    });
    document.body.classList.toggle('is-offline', off);
    $('offline').hidden = !off;
  }
  function setState(s) { state = s; render(); }

  // ---- Player ----
  // hls.js is loaded only when a station needs it.
  let hls = null;
  let hlsLoading = null;
  function loadHls() {
    if (window.Hls) return Promise.resolve();
    if (!hlsLoading) {
      hlsLoading = new Promise((ok, no) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/hls.light.min.js';
        sc.onload = ok;
        sc.onerror = () => { hlsLoading = null; no(); };
        document.head.appendChild(sc);
      });
    }
    return hlsLoading;
  }
  function dropHls() { if (hls) { try { hls.destroy(); } catch (e) { /* ignore */ } hls = null; } }
  function start(myTry) {
    const p = audio.play();
    if (p && p.catch) p.catch((e) => { if (myTry === tries && e && e.name !== 'AbortError') fail(); });
  }
  function startNative(myTry) { audio.src = current.url; start(myTry); }
  function startHls(myTry) {
    const station = current;
    loadHls().then(() => {
      if (myTry !== tries) return;
      if (!window.Hls || !window.Hls.isSupported()) { startNative(myTry); return; }
      hls = new window.Hls({ enableWorker: true });
      // hls.js retries a few times by itself; an error it calls fatal ends this try.
      hls.on(window.Hls.Events.ERROR, (ev, d) => { if (d && d.fatal && myTry === tries) fail(); });
      hls.loadSource(station.url);
      hls.attachMedia(audio);
      start(myTry);
    }, () => { if (myTry === tries) startNative(myTry); });
  }

  // ---- Player ----
  function play() {
    if (!navigator.onLine) { render(); return; }
    wantPlay = true;
    setState('connecting');
    const myTry = ++tries;
    dropHls();
    if (current.hls) startHls(myTry); else startNative(myTry);
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: R.name(current, lang), artist: T.live, album: T.title, artwork: [{ src: new URL('icon.svg', location.href).href, sizes: '192x192', type: 'image/svg+xml' }] }); } catch (e) { /* ignore */ }
    }
  }
  function stop() {
    wantPlay = false;
    tries++;
    dropHls();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();                 // a live stream keeps downloading until the source is cleared
    setState('ready');
  }
  function fail() {
    tries++;
    dropHls();
    audio.removeAttribute('src');
    setState(navigator.onLine ? 'failed' : 'ready');
  }
  function choose(s) {
    const same = s.key === current.key;
    if (same && (state === 'playing' || state === 'connecting')) { stop(); return; }
    current = s;
    play();
  }
  audio.addEventListener('playing', () => { set('radio.last', current.key); setState('playing'); });
  audio.addEventListener('waiting', () => { if (wantPlay) setState('connecting'); });
  audio.addEventListener('error', () => { if (wantPlay && audio.getAttribute('src') === current.url) fail(); });
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.setActionHandler('play', play); navigator.mediaSession.setActionHandler('pause', stop); navigator.mediaSession.setActionHandler('stop', stop); } catch (e) { /* ignore */ }
  }

  // Volume (kept on the tablet).
  const vol = parseInt(get('radio.volume', '80'), 10);
  $('volume').value = Number.isFinite(vol) ? vol : 80;
  $('volume').setAttribute('aria-label', T.volume);
  audio.volume = $('volume').value / 100;
  $('volume').addEventListener('input', () => { audio.volume = $('volume').value / 100; set('radio.volume', $('volume').value); });

  // ---- Offline ----
  window.addEventListener('offline', render);
  window.addEventListener('online', () => { render(); if (wantPlay && state !== 'playing') play(); });

  render();

  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    set('app.lang', lang === 'ar' ? 'en' : 'ar');
    location.reload();
  });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes, but never while the radio plays.
  // (No clock screensaver here: it would stop the radio.)
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => {
      clearTimeout(idle);
      idle = setTimeout(() => { if (wantPlay) reset(); else location.href = '../'; }, IDLE_MIN * 60000);
    };
    ['pointerdown', 'keydown', 'wheel', 'input'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }
})();
