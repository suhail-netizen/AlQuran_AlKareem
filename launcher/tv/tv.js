// Video tab of the Live screen (../radio/index.html): SBA's Holy Quran TV (Makkah) and Sunnah TV
// (Madinah), in our own player. Channels are listed in tv-core.js. Streams play through hls.js
// (../radio/vendor/), or the browser's own HLS player where hls.js can't run (Safari).
// The page itself (bar, tabs, offline note, idle return) is ../radio/live.js; the Audio tab is radio.js.
// Opening a channel stops the radio, and playing a station closes the channel (window.LiveTV.close).
// Saved on the tablet (removed only by "Delete my data"): 'tv.last' (last channel) and 'tv.muted'.
(function () {
  const C = window.TV;
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';

  const T = {
    ar: {
      title: 'البث المباشر', live: 'بث مباشر', watch: 'اضغط للمشاهدة', watching: 'تُعرض الآن',
      connecting: 'جارٍ الاتصال…', failed: 'تعذّر تشغيل البث الآن. أعد المحاولة بعد قليل.',
      mute: 'كتم الصوت', unmute: 'تشغيل الصوت', full: 'ملء الشاشة', exitFull: 'تصغير', close: 'إغلاق',
    },
    en: {
      title: 'Live TV', live: 'Live', watch: 'Tap to watch', watching: 'Showing now',
      connecting: 'Connecting…', failed: 'The broadcast could not start right now. Please try again shortly.',
      mute: 'Mute', unmute: 'Sound on', full: 'Full screen', exitFull: 'Exit full screen', close: 'Close',
    },
  }[lang];

  const video = $('video');
  const player = $('player');
  const screen = $('screen');
  let current = null;             // the channel shown, or null
  let state = 'idle';             // idle | connecting | playing | failed
  let tries = 0;                  // each start is a try; late events from an older try are ignored
  let hls = null;
  let hlsLoading = null;

  // ---- Icons ----
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    tv: '<svg class="i-tv" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 3l3 3 3-3M10 9.5v5l4-2.5z"/></svg>',
    sound: svg('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11'),
    muted: svg('M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6'),
    full: svg('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'),
    exitFull: svg('M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5'),
    close: svg('M6 6l12 12M18 6L6 18'),
  };

  // ---- Channel cards ----
  const cards = C.CHANNELS.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card station';
    b.dataset.key = c.key;
    b.innerHTML = `<span class="play">${I.tv}</span>
      <span class="st-text"><span class="st-name"></span><span class="st-sub"></span><span class="st-state"></span></span>`;
    b.querySelector('.st-name').textContent = C.name(c, lang);
    b.querySelector('.st-sub').textContent = `${C.place(c, lang)} · ${T.live}`;
    b.addEventListener('click', () => open(c));
    $('channels').appendChild(b);
    return b;
  });

  function render() {
    const off = !navigator.onLine;
    cards.forEach((b) => {
      const on = current && b.dataset.key === current.key;
      b.classList.toggle('current', !!on);
      b.querySelector('.st-state').textContent = off ? '' : on ? (state === 'playing' ? T.watching : state === 'failed' ? '' : T.connecting) : T.watch;
      b.disabled = off && !on;
    });
    player.hidden = !current;
    player.dataset.state = state;
    if (current) {
      $('now-name').textContent = C.name(current, lang);
      $('now-place').textContent = `${C.place(current, lang)} · ${T.live}`;
    }
    $('screen-text').textContent = state === 'failed' ? T.failed : state === 'connecting' ? T.connecting : '';
    renderTools();
  }
  function renderTools() {
    const isFull = !!document.fullscreenElement || screen.classList.contains('full');
    $('mute-btn').innerHTML = `${video.muted ? I.muted : I.sound}<span>${video.muted ? T.unmute : T.mute}</span>`;
    $('full-btn').innerHTML = `${isFull ? I.exitFull : I.full}<span>${isFull ? T.exitFull : T.full}</span>`;
    $('close-btn').innerHTML = `${I.close}<span>${T.close}</span>`;
  }
  function setState(s) { state = s; render(); }

  // ---- Player ----
  function loadHls() {
    if (window.Hls) return Promise.resolve();
    if (!hlsLoading) {
      hlsLoading = new Promise((ok, no) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/hls.light.min.js';   // the page is ../radio/
        sc.onload = ok;
        sc.onerror = () => { hlsLoading = null; no(); };
        document.head.appendChild(sc);
      });
    }
    return hlsLoading;
  }
  function dropHls() { if (hls) { try { hls.destroy(); } catch (e) { /* ignore */ } hls = null; } }
  function startPlay(myTry) {
    const p = video.play();
    if (p && p.catch) p.catch((e) => { if (myTry === tries && e && e.name !== 'AbortError') fail(); });
  }
  function start() {
    if (!current) return;
    if (!navigator.onLine) { render(); return; }
    const myTry = ++tries;
    const ch = current;
    dropHls();
    setState('connecting');
    loadHls().catch(() => null).then(() => {
      if (myTry !== tries) return;
      if (window.Hls && window.Hls.isSupported()) {
        hls = new window.Hls({ enableWorker: true, capLevelToPlayerSize: true });
        // hls.js retries a few times by itself; an error it calls fatal ends this try.
        hls.on(window.Hls.Events.ERROR, (ev, d) => { if (d && d.fatal && myTry === tries) fail(); });
        hls.loadSource(ch.url);
        hls.attachMedia(video);
      } else {
        video.src = ch.url;
      }
      startPlay(myTry);
    });
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: C.name(ch, lang), artist: T.live, album: T.title }); } catch (e) { /* ignore */ }
    }
  }
  function halt() {
    tries++;
    dropHls();
    video.pause();
    video.removeAttribute('src');
    video.load();                 // a live stream keeps downloading until the source is cleared
  }
  function fail() { halt(); setState(navigator.onLine ? 'failed' : 'idle'); }
  function open(c) {
    if (current && current.key === c.key && state !== 'failed') { player.scrollIntoView({ block: 'nearest' }); return; }
    if (window.LiveRadio) window.LiveRadio.stop();   // one broadcast at a time
    current = c;
    if (window.TVPrayer) window.TVPrayer.show(c);
    fitShape();
    start();
    player.scrollIntoView({ block: 'nearest' });
  }
  function close() {
    if (!current) return;
    exitFull();
    halt();
    current = null;
    if (window.TVPrayer) window.TVPrayer.hide();
    setState('idle');
  }
  // Fit the box to the picture's own shape (videoWidth/Height already allow for non-square pixels).
  // A channel's own aspect wins (the picture is then drawn at that shape: object-fit fill).
  function fitShape() {
    const ar = (current && current.aspect) || (video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 0);
    if (ar) screen.style.setProperty('--ar', ar.toFixed(4));
    const crop = (current && current.crop) || [0, 0];
    screen.style.setProperty('--ct', crop[0].toFixed(4));
    screen.style.setProperty('--cb', crop[1].toFixed(4));
    screen.classList.toggle('fixed-shape', !!(current && current.aspect));
  }
  video.addEventListener('loadedmetadata', fitShape);
  video.addEventListener('resize', fitShape);
  video.addEventListener('playing', () => { if (current) { set('tv.last', current.key); setState('playing'); } });
  video.addEventListener('waiting', () => { if (current && state === 'playing') setState('connecting'); });
  video.addEventListener('error', () => { if (current && !hls && video.getAttribute('src')) fail(); });

  // Tap the failed screen to try again.
  screen.addEventListener('click', () => {
    if (state === 'failed') { start(); return; }
    if (screen.classList.contains('full') || document.fullscreenElement) exitFull();
  });

  // Sound: starts with sound (the tap on a channel allows it); the choice is kept.
  video.muted = get('tv.muted') === '1';
  $('mute-btn').addEventListener('click', () => { video.muted = !video.muted; set('tv.muted', video.muted ? '1' : '0'); renderTools(); });

  // Full screen: the browser's own where allowed, otherwise the video fills the page.
  function enterFull() {
    if (screen.requestFullscreen) {
      screen.requestFullscreen().catch(() => { screen.classList.add('full'); renderTools(); });
    } else {
      screen.classList.add('full');
    }
    renderTools();
  }
  function exitFull() {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    screen.classList.remove('full');
    renderTools();
  }
  $('full-btn').addEventListener('click', () => { if (document.fullscreenElement || screen.classList.contains('full')) exitFull(); else enterFull(); });
  document.addEventListener('fullscreenchange', renderTools);
  $('close-btn').addEventListener('click', close);

  // ---- Offline ----
  window.addEventListener('offline', () => { if (current) { halt(); setState('connecting'); } render(); });
  window.addEventListener('online', () => { render(); if (current) start(); });

  render();

  window.LiveTV = { close, busy: () => !!current };
})();
