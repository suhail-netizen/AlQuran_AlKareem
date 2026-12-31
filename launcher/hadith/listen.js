// ------------------------------------------------------------------
// Listen: a computer voice reads the hadith aloud, for people who find classical Arabic hard to read
// (Suhail, Dec 28 2026). Only hadith listed in data/audio.json get the button. An-Nawawi's Forty went live
// on Suhail's word before a scholar's review, so the bar says «under review»: change T.voice once it is done.
//  - data/audio.json: { "<section>": { "v": "<folder>", "n": [1, 2, ...] } }
//  - Audio: https://audio.mutasami.sa/hadith/<folder>/NNN.webm (Opus, made by tools/build_hadith_audio.py).
//    A changed recording goes in a new folder, since the files are cached for good.
//  - Each hadith heard is kept in the cache "hadith-audio", so it plays offline after that; kiosk tablets
//    save the whole section when it is opened. "Delete my data" in My account removes it.
//  - Playback pauses for the prayer-time Takbir/Athan ("app-sound" from athan-alert.js), and while it
//    plays the tablet does not lock itself ("hadith-listening", heard by ../lock.js).
// ?audiobase=<url> (remembered as app.audioBase, shared with the Quran reader; "default" clears it)
// serves the files from elsewhere, for testing.
// ------------------------------------------------------------------
window.HadithListen = (() => {
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const EN = get('app.lang') === 'en';
  const KIOSK = get('app.kiosk') === '1';
  const T = EN
    ? { play: 'Listen', pause: 'Pause', resume: 'Continue', wait: 'Loading…', voice: 'Computer voice, under review', err: 'Could not load the audio, please try again.', off: 'This hadith is not saved on the device; it needs the internet.' }
    : { play: 'استمع', pause: 'إيقاف مؤقت', resume: 'متابعة', wait: 'جارٍ التحميل…', voice: 'صوت آلي قيد المراجعة', err: 'تعذّر تحميل الصوت، حاول مرة أخرى.', off: 'هذا الحديث غير محفوظ على الجهاز، ويحتاج إلى اتصال بالإنترنت.' };
  const BASE = (() => {
    try {
      const q = new URLSearchParams(location.search).get('audiobase');
      if (q === 'default') localStorage.removeItem('app.audioBase');
      else if (q) localStorage.setItem('app.audioBase', q.endsWith('/') ? q : `${q}/`);
    } catch (e) { /* ignore */ }
    return get('app.audioBase') || 'https://audio.mutasami.sa/';
  })();
  const CACHE = 'hadith-audio';

  let list = {};
  const ready = fetch('data/audio.json').then((r) => (r.ok ? r.json() : {})).then((j) => { list = j; }).catch(() => {});
  const has = (sec, n) => !!(list[sec] && list[sec].n.includes(n));
  const url = (sec, n) => `${BASE}hadith/${list[sec].v}/${String(n).padStart(3, '0')}.webm`;

  async function blobOf(u) {
    let cache = null;
    try { cache = await caches.open(CACHE); } catch (e) { /* no Cache Storage */ }
    const hit = cache && await cache.match(u);
    if (hit) return hit.blob();
    const res = await fetch(u, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (cache) { try { await cache.put(u, res.clone()); } catch (e) { /* storage full: still play */ } }
    return res.blob();
  }

  // Recordings from a replaced folder are never played again, so free their space.
  ready.then(async () => {
    const now = Object.values(list).map((s) => `/hadith/${s.v}/`);
    if (!now.length || !('caches' in window)) return;
    const cache = await caches.open(CACHE);
    for (const r of await cache.keys()) if (!now.some((p) => r.url.includes(p))) await cache.delete(r);
  }).catch(() => {});

  // Kiosk tablets save the section, one file at a time, so it works offline.
  const saving = new Set();
  async function save(sec) {
    if (!KIOSK || !list[sec] || saving.has(sec)) return;
    saving.add(sec);
    try { for (const n of list[sec].n) await blobOf(url(sec, n)); } catch (e) { saving.delete(sec); }
  }

  const audio = new Audio();
  let cur = null;            // the bar in use: { bar, btn, label, line, msg }
  let token = 0;             // ignores a download that ends after another hadith was chosen
  let objUrl = null;
  let athanPaused = false;

  function show(b, state) {
    b.bar.dataset.state = state;
    b.label.textContent = T[state];
    b.btn.setAttribute('aria-pressed', String(state === 'pause'));
  }
  function release() {
    if (!cur) return;
    audio.pause();
    show(cur, 'play');
    cur.line.style.width = '0';
    cur = null;
  }

  async function start(b, u) {
    release();
    const my = ++token;
    cur = b;
    b.msg.textContent = '';
    show(b, 'wait');
    let blob;
    try { blob = await blobOf(u); } catch (e) {
      if (my !== token) return;
      release();
      b.msg.textContent = navigator.onLine ? T.err : T.off;
      return;
    }
    if (my !== token || !b.bar.isConnected) return;
    if (objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(blob);
    audio.src = objUrl;
    audio.play().catch(() => { if (my === token) release(); });
  }

  audio.addEventListener('play', () => { if (cur) show(cur, 'pause'); });
  audio.addEventListener('pause', () => { if (cur && cur.bar.dataset.state === 'pause' && !audio.ended) show(cur, 'resume'); });
  audio.addEventListener('ended', release);
  let told = 0;
  audio.addEventListener('timeupdate', () => {
    if (!cur) return;
    if (!cur.bar.isConnected) { release(); return; }        // another كتاب, section or search was opened
    if (audio.duration) cur.line.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    if (!audio.paused && Date.now() - told > 20000) {
      told = Date.now();
      document.dispatchEvent(new Event('hadith-listening'));
    }
  });
  window.addEventListener('app-sound', (e) => {
    if (e.detail.playing) {
      if (!audio.paused) { athanPaused = true; audio.pause(); }
    } else if (athanPaused) {
      athanPaused = false;
      if (cur) audio.play().catch(() => {});
    }
  });

  // The Listen bar for one hadith, or null when it has no approved recording.
  function bar(sec, n) {
    if (!has(sec, n)) return null;
    const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
    const b = { bar: make('div', 'listen'), btn: make('button', 'tr-btn listen-btn'), label: make('span', 'listen-label'), line: make('span', 'listen-line'), msg: make('p', 'listen-msg') };
    b.btn.type = 'button';
    b.btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
    b.btn.append(b.label);
    b.msg.setAttribute('role', 'status');
    const track = make('span', 'listen-track');
    track.append(b.line);
    b.bar.append(b.btn, track, make('span', 'listen-voice', T.voice), b.msg);
    show(b, 'play');
    b.btn.addEventListener('click', () => {
      if (cur !== b) { start(b, url(sec, n)); return; }
      if (b.bar.dataset.state === 'wait') { token += 1; release(); return; }
      if (audio.paused) audio.play().catch(() => {}); else audio.pause();
    });
    return b.bar;
  }

  return { ready, bar, save, busy: () => !audio.paused };
})();
