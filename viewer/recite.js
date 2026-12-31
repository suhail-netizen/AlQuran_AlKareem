// ------------------------------------------------------------------
// Recitation: listen to the Quran ayah by ayah while reading.
//  - Start: the Play icon in the ayah sheet (from that ayah) or "Listen" in the top bar (from the first
//    ayah on the page). The first time, a short chooser asks for the reciter, one ayah or continuous
//    (until the reader stops it), and whether to download the whole recitation now or keep each ayah
//    as it is heard. Everything else lives in the player bar, so the ayah sheet stays clear for tafsir.
//  - Player bar: stop, previous, play/pause, next, the reciter and ayah (tap to change the reciter),
//    One ayah / Continuous, and Repeat (off by default: each ayah plays once).
//  - The ayah being recited is lit in gold on the Mushaf and the pages turn with the recitation.
//  - Audio: one Opus file per ayah, https://audio.mutasami.sa/<reciter>/SSSAAA.webm (40 kbps mono,
//    from EveryAyah's recordings). Each ayah heard is kept in the cache "quran-audio-<reciter>", so it
//    plays offline after that; the Recitation tab in the Index downloads a whole reciter or one juz,
//    and deletes them. "Delete my data" in My account removes them too.
//  - Kiosk: playback pauses for the prayer-time Takbir/Athan (athan-alert.js sends "app-sound") and
//    resumes after it; while it plays the reader does not go back to the start screen when idle, and
//    the screen stays on (Wake Lock). The tablets need audio.mutasami.sa in Fully's whitelist.
// Settings on the device: quran.recite.reciter, quran.recite.mode ('one' | 'cont'), quran.recite.chosen.
// ?audiobase=<url> (remembered as app.audioBase; ?audiobase=default clears it) serves the files from
// elsewhere, for testing.
// Uses app.js's globals (INDEX, tx, num, toast, goToPage, visiblePages, ayahPage, loaded, selected,
// closeSheet, currentPage, store, setting, KIOSK, EN, $).
// ------------------------------------------------------------------
(() => {
  const RECITERS = [
    { id: 'huthaify', ar: 'علي الحذيفي', en: 'Ali al-Huthaify', sub: { ar: 'مرتّل، تسجيل المدينة', en: 'Murattal, Madinah recording' }, mb: 571 },
    { id: 'muallim', ar: 'محمود خليل الحصري، المعلّم', en: 'al-Husary, Muallim', sub: { ar: 'تلاوة تعليمية بطيئة', en: 'Slow teaching recital' }, mb: 911 },
    { id: 'husary', ar: 'محمود خليل الحصري، مرتّل', en: 'al-Husary, Murattal', sub: { ar: 'مرتّل', en: 'Murattal' }, mb: 814 },
    { id: 'minshawi', ar: 'محمد صدّيق المنشاوي', en: 'al-Minshawi', sub: { ar: 'مرتّل', en: 'Murattal' }, mb: 556 },
    { id: 'ayyub', ar: 'محمد أيوب', en: 'Muhammad Ayyub', sub: { ar: 'مرتّل', en: 'Murattal' }, mb: 619 },
  ];
  const DEFAULT_RECITER = 'huthaify';      // Suhail's choice (Dec 20 2026)
  const TOTAL_AYAT = 6236;
  const PARALLEL = 6;

  // ---- Settings ----
  const BASE = (() => {
    try {
      const q = new URLSearchParams(location.search).get('audiobase');
      if (q === 'default') localStorage.removeItem('app.audioBase');
      else if (q) localStorage.setItem('app.audioBase', q.endsWith('/') ? q : `${q}/`);
    } catch (e) { /* ignore */ }
    return setting('app.audioBase') || 'https://audio.mutasami.sa/';
  })();
  const reciterOf = (id) => RECITERS.find((r) => r.id === id) || RECITERS.find((r) => r.id === DEFAULT_RECITER);
  let reciter = reciterOf(setting('quran.recite.reciter', DEFAULT_RECITER));
  let mode = setting('quran.recite.mode', 'cont') === 'one' ? 'one' : 'cont';
  let repeat = false;                       // each ayah plays once unless the reader taps Repeat
  const rName = (r) => (EN ? r.en : r.ar);
  const pad = (n) => String(n).padStart(3, '0');
  const fileUrl = (r, s, a) => `${BASE}${r.id}/${pad(s)}${pad(a)}.webm`;
  const cacheName = (r) => `quran-audio-${r.id}`;
  const verses = (s) => INDEX.surahs[s - 1].verses;

  // Every ayah in order, from one to the other (inclusive).
  function* ayat(from, to) {
    let [s, a] = from;
    while (s < to[0] || (s === to[0] && a <= to[1])) {
      yield [s, a];
      a += 1;
      if (a > verses(s)) { s += 1; a = 1; if (s > 114) return; }
    }
  }
  // The ayat of juz j: from the first ayah of its first page to the last ayah before the next juz.
  function juzRange(j) {
    const first = INDEX.pages[INDEX.juz[j - 1] - 1].first;
    const last = j < 30 ? INDEX.pages[INDEX.juz[j] - 2].last : [114, 6];
    return [first, last];
  }

  // ---- Fetching one ayah: from the cache, or from the server and then kept ----
  async function ayahBlob(r, s, a) {
    const url = fileUrl(r, s, a);
    let cache = null;
    try { cache = await caches.open(cacheName(r)); } catch (e) { /* no Cache Storage */ }
    if (cache) {
      const hit = await cache.match(url);
      if (hit) return hit.blob();
    }
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (cache) { try { await cache.put(url, res.clone()); } catch (e) { /* storage full: still play */ } }
    return res.blob();
  }

  // ---- Player ----
  const audio = new Audio();
  audio.preload = 'auto';
  let cur = null;               // { s, a, bism } the ayah playing (bism: the Bismillah before ayah 1)
  let active = false;           // the player bar is up
  let wantPlay = false;         // playing or about to (false when paused or stopped)
  let athanPaused = false;
  let objUrl = null;
  let token = 0;                // ignores a fetch that finishes after the reader moved on
  let wake = null;

  const needsBismillah = (s, a) => a === 1 && s !== 1 && s !== 9;

  async function load(s, a, bism) {
    const my = ++token;
    cur = { s, a, bism };
    render();
    markAyah(bism ? null : cur);
    if (!bism) follow(s, a);
    let blob;
    try {
      blob = await ayahBlob(reciter, bism ? 1 : s, bism ? 1 : a);
    } catch (e) {
      if (my !== token) return;
      wantPlay = false;
      render();
      toast(navigator.onLine
        ? tx('تعذّر تحميل التلاوة، حاول مرة أخرى', 'Could not load the recitation, please try again')
        : tx('هذه الآية غير محفوظة على الجهاز، وتحتاج إلى اتصال بالإنترنت', 'This ayah is not saved on the device; it needs the internet'));
      return;
    }
    if (my !== token) return;
    if (objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(blob);
    audio.src = objUrl;
    if (wantPlay) playNow();
    if (mode === 'cont' && !bism) prefetch(next(s, a));
  }

  function playNow() {
    try {
      const p = audio.play();
      if (p && p.catch) p.catch(() => { wantPlay = false; render(); });
    } catch (e) { wantPlay = false; }
    keepAwake(true);
    render();
  }

  const next = (s, a) => (a < verses(s) ? [s, a + 1] : s < 114 ? [s + 1, 1] : null);
  const prev = (s, a) => (a > 1 ? [s, a - 1] : s > 1 ? [s - 1, verses(s - 1)] : null);
  function prefetch(n) { if (n) ayahBlob(reciter, n[0], n[1]).catch(() => {}); }

  function start(s, a) {
    active = true;
    wantPlay = true;
    document.body.classList.add('reciting');
    load(s, a, needsBismillah(s, a));
  }

  function stop() {
    token++;
    wantPlay = false;
    active = false;
    athanPaused = false;
    try { audio.pause(); } catch (e) { /* ignore */ }
    audio.removeAttribute('src');
    if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
    cur = null;
    markAyah(null);
    keepAwake(false);
    document.body.classList.remove('reciting');
    render();
  }

  function togglePlay() {
    if (!cur) return;
    if (wantPlay) { wantPlay = false; audio.pause(); keepAwake(false); render(); return; }
    wantPlay = true;
    if (audio.src && audio.readyState > 0) { if (audio.ended) audio.currentTime = 0; playNow(); } else load(cur.s, cur.a, cur.bism);
  }

  function step(dir) {
    if (!cur) return;
    wantPlay = true;
    if (dir > 0 && cur.bism) return load(cur.s, cur.a, false);   // skip the Bismillah
    const n = dir > 0 ? next(cur.s, cur.a) : prev(cur.s, cur.a);
    if (!n) return;
    load(n[0], n[1], dir > 0 && needsBismillah(n[0], n[1]));
  }

  audio.addEventListener('ended', () => {
    if (!cur || !wantPlay) return;
    if (cur.bism) return load(cur.s, cur.a, false);
    if (repeat) { audio.currentTime = 0; return playNow(); }
    if (mode === 'one') { wantPlay = false; keepAwake(false); render(); return; }
    const n = next(cur.s, cur.a);
    if (!n) { wantPlay = false; keepAwake(false); render(); return; }
    load(n[0], n[1], needsBismillah(n[0], n[1]));
  });
  audio.addEventListener('pause', () => render());
  audio.addEventListener('playing', () => render());

  // The prayer-time Takbir or Athan pauses the recitation; it carries on afterwards.
  window.addEventListener('app-sound', (e) => {
    if (e.detail && e.detail.playing) {
      if (active && wantPlay) { athanPaused = true; wantPlay = false; audio.pause(); render(); }
    } else if (athanPaused) {
      athanPaused = false;
      if (active && cur) { wantPlay = true; playNow(); }
    }
  });

  // Keep the screen on while reciting (where the browser allows it).
  async function keepAwake(on) {
    try {
      if (on && !wake && navigator.wakeLock) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!on && wake) { const w = wake; wake = null; await w.release(); }
    } catch (e) { wake = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wantPlay) keepAwake(true);
  });

  // ---- The Mushaf: highlight the ayah and turn the page ----
  function markAyah(c) {
    for (const { root } of loaded.values()) markIn(root, c);
  }
  function markIn(root, c) {
    root.querySelectorAll('.ayahPolygon.reciting').forEach((el) => el.classList.remove('reciting'));
    if (c) root.querySelectorAll(`.ayahPolygon[surah="${c.s}"][ayah="${c.a}"]`).forEach((el) => el.classList.add('reciting'));
  }
  function follow(s, a) {
    const p = ayahPage(s, a);
    if (p && !visiblePages().includes(p)) goToPage(p, 300);
  }

  // ---- Player bar ----
  const bar = $('player');
  function render() {
    bar.hidden = !active;
    if (!active) return;
    const playing = wantPlay;
    $('pl-play').classList.toggle('on', playing);
    const pl = playing ? tx('إيقاف مؤقت', 'Pause') : tx('تشغيل', 'Play');
    $('pl-play').setAttribute('aria-label', pl); $('pl-play').title = pl;
    $('pl-reciter').textContent = rName(reciter);
    $('pl-where').textContent = cur
      ? (cur.bism ? tx('البسملة', 'Bismillah') : `${surahName(cur.s)} · ${num(cur.a)}`)
      : '';
    $('pl-mode').textContent = mode === 'one' ? tx('آية واحدة', 'One ayah') : tx('متواصل', 'Continuous');
    $('pl-mode').setAttribute('aria-pressed', String(mode === 'cont'));
    $('pl-repeat').setAttribute('aria-pressed', String(repeat));
    $('pl-repeat').classList.toggle('on', repeat);
  }

  function setMode(m) {
    mode = m;
    store('quran.recite.mode', m);
    render();
    toast(m === 'one' ? tx('آية واحدة ثم يتوقف', 'One ayah, then it stops') : tx('متواصل حتى تُوقفه', 'Continuous, until you stop it'));
  }

  function setReciter(id) {
    const r = reciterOf(id);
    if (r === reciter) return;
    reciter = r;
    store('quran.recite.reciter', r.id);
    render();
    renderTab();
    if (active && cur) load(cur.s, cur.a, cur.bism);   // the same ayah in the new voice
  }

  // ---- The chooser: shown the first time, and from the reciter's name in the player bar ----
  let afterChoose = null;
  function openChooser(then) {
    afterChoose = then || null;
    const list = $('ch-reciters');
    list.replaceChildren();
    for (const r of RECITERS) {
      const l = document.createElement('label');
      l.className = 'ch-row';
      l.innerHTML = '<input type="radio" name="ch-reciter"><span><b></b><small></small></span>';
      l.querySelector('input').value = r.id;
      l.querySelector('input').checked = r === reciter;
      l.querySelector('b').textContent = rName(r);
      l.querySelector('small').textContent = r.sub[EN ? 'en' : 'ar'];
      list.appendChild(l);
    }
    document.querySelector(`input[name="ch-mode"][value="${mode}"]`).checked = true;
    document.querySelector('input[name="ch-save"][value="stream"]').checked = true;
    updateChooserSize();
    $('ch-start').textContent = then ? tx('ابدأ الاستماع', 'Start listening') : tx('حفظ', 'Save');
    $('chooser').hidden = false;
    $('chooser').setAttribute('aria-hidden', 'false');
  }
  function updateChooserSize() {
    const id = (document.querySelector('input[name="ch-reciter"]:checked') || {}).value;
    const r = reciterOf(id);
    $('ch-save-all').textContent = `${tx('نزّل التلاوة كاملة الآن', 'Download the whole recitation now')} (${r.mb} MB)`;
  }
  function closeChooser() {
    $('chooser').hidden = true;
    $('chooser').setAttribute('aria-hidden', 'true');
    afterChoose = null;
  }
  function confirmChooser() {
    const id = document.querySelector('input[name="ch-reciter"]:checked').value;
    const m = document.querySelector('input[name="ch-mode"]:checked').value;
    const save = document.querySelector('input[name="ch-save"]:checked').value;
    const then = afterChoose;
    closeChooser();
    store('quran.recite.chosen', '1');
    mode = m === 'one' ? 'one' : 'cont';
    store('quran.recite.mode', mode);
    setReciter(id);
    render();
    if (save === 'all') download(reciter, [[1, 1], [114, 6]]);
    if (then) then();
  }

  // Start from an ayah, asking the first time.
  function listen(s, a) {
    if (setting('quran.recite.chosen') !== '1') return openChooser(() => start(s, a));
    start(s, a);
  }

  // ---- Downloads (the Recitation tab in the Index) ----
  const busy = new Map();       // reciter id -> { done, total }
  const savedCount = new Map(); // reciter id -> number of ayat saved

  async function countSaved(r) {
    try {
      if (!(await caches.has(cacheName(r)))) return 0;
      return (await (await caches.open(cacheName(r))).keys()).length;
    } catch (e) { return 0; }
  }

  async function download(r, range) {
    if (busy.has(r.id)) return;
    let cache;
    try { cache = await caches.open(cacheName(r)); } catch (e) { return toast(tx('لا يمكن الحفظ في هذا المتصفح', 'This browser cannot save audio')); }
    const have = new Set((await cache.keys()).map((q) => q.url));
    const todo = [...ayat(range[0], range[1])].map(([s, a]) => fileUrl(r, s, a)).filter((u) => !have.has(u));
    if (!have.has(fileUrl(r, 1, 1))) todo.push(fileUrl(r, 1, 1));   // the Bismillah before each surah
    const job = { done: 0, total: todo.length, failed: 0 };
    busy.set(r.id, job);
    renderTab();
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const u = todo[i++];
        try {
          const res = await fetch(u, { mode: 'cors' });
          if (!res.ok) throw new Error(res.status);
          await cache.put(u, res);
        } catch (e) { job.failed += 1; }
        job.done += 1;
        if (job.done % 25 === 0 || job.done === job.total) renderProgress(r);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    busy.delete(r.id);
    savedCount.set(r.id, await countSaved(r));
    renderTab();
    toast(job.failed
      ? tx(`لم تُحفظ ${job.failed} آية، أعد المحاولة عند توفر الاتصال`, `${job.failed} ayat were not saved; try again when online`)
      : tx(`تم حفظ تلاوة ${r.ar}`, `${r.en} saved on this device`));
  }

  async function removeReciter(r) {
    try { await caches.delete(cacheName(r)); } catch (e) { /* ignore */ }
    savedCount.set(r.id, 0);
    renderTab();
    toast(tx('حُذفت التلاوة المحفوظة', 'Saved recitation deleted'));
  }

  function renderProgress(r) {
    const job = busy.get(r.id);
    const li = document.querySelector(`#recite-list li[data-id="${r.id}"]`);
    if (!li || !job) return;
    li.querySelector('progress').max = job.total;
    li.querySelector('progress').value = job.done;
    li.querySelector('.t-status').textContent = `${tx('جارٍ التنزيل', 'Downloading')} ${num(job.done)} / ${num(job.total)}`;
  }

  async function renderTab() {
    const list = $('recite-list');
    if (!list) return;
    await Promise.all(RECITERS.map(async (r) => { if (!busy.has(r.id)) savedCount.set(r.id, await countSaved(r)); }));
    list.replaceChildren();
    for (const r of RECITERS) {
      const n = savedCount.get(r.id) || 0;
      const full = n >= TOTAL_AYAT;
      const job = busy.get(r.id);
      const li = document.createElement('li');
      li.dataset.id = r.id;
      li.innerHTML = `<label class="r-pick"><input type="radio" name="recite-reciter"><span><span class="t-name"></span><span class="t-sub"></span></span></label>
        <div class="t-actions"><button type="button" class="r-all"></button><select class="r-juz"></select><button type="button" class="ghost r-del"></button></div>
        <progress hidden></progress><span class="t-status"></span>`;
      const radio = li.querySelector('input');
      radio.checked = r === reciter;
      radio.addEventListener('change', () => { if (radio.checked) { setReciter(r.id); toast(rName(r)); } });
      li.querySelector('.t-name').textContent = rName(r);
      li.querySelector('.t-sub').textContent = r.sub[EN ? 'en' : 'ar'];
      const all = li.querySelector('.r-all');
      all.textContent = `${tx('تنزيل الكل', 'Download all')} (${r.mb} MB)`;
      all.disabled = !!job || full;
      all.addEventListener('click', () => download(r, [[1, 1], [114, 6]]));
      const sel = li.querySelector('.r-juz');
      sel.disabled = !!job || full;
      sel.innerHTML = `<option value="">${tx('تنزيل جزء…', 'Download a juz…')}</option>` +
        Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">${tx('الجزء', 'Juz')} ${num(i + 1)}</option>`).join('');
      sel.addEventListener('change', () => { const j = +sel.value; sel.value = ''; if (j) download(r, juzRange(j)); });
      const del = li.querySelector('.r-del');
      del.textContent = tx('حذف المحفوظ', 'Delete saved');
      del.hidden = !n || !!job;
      del.addEventListener('click', () => removeReciter(r));
      const st = li.querySelector('.t-status');
      if (job) {
        li.querySelector('progress').hidden = false;
        renderProgress(r);
      } else {
        st.textContent = full ? `✓ ${tx('محفوظة كاملة على الجهاز', 'All saved on this device')}`
          : n ? `${tx('محفوظ على الجهاز', 'Saved on this device')}: ${num(Math.min(n, TOTAL_AYAT))} ${tx('من', 'of')} ${num(TOTAL_AYAT)} ${tx('آية', 'ayat')}`
            : tx('تُسمع بالاتصال، وتُحفظ كل آية بعد سماعها', 'Streams online; each ayah is kept once heard');
      }
      list.appendChild(li);
    }
  }

  // ---- Wiring ----
  function setup() {
    $('listen-btn').addEventListener('click', () => {
      if (active) return togglePlay();
      const pg = INDEX.pages[currentPage - 1];
      listen(pg.first[0], pg.first[1]);
    });
    $('ayah-play').addEventListener('click', () => {
      if (!selected) return;
      const { surah, ayah } = selected;
      closeSheet();
      listen(surah, ayah);
    });
    $('pl-play').addEventListener('click', togglePlay);
    $('pl-next').addEventListener('click', () => step(1));
    $('pl-prev').addEventListener('click', () => step(-1));
    $('pl-stop').addEventListener('click', stop);
    $('pl-repeat').addEventListener('click', () => {
      repeat = !repeat;
      render();
      toast(repeat ? tx('تكرار الآية: يعمل', 'Repeat ayah: on') : tx('تكرار الآية: متوقف', 'Repeat ayah: off'));
    });
    $('pl-mode').addEventListener('click', () => setMode(mode === 'one' ? 'cont' : 'one'));
    $('pl-who').addEventListener('click', () => openChooser(null));
    $('ch-cancel').addEventListener('click', closeChooser);
    $('ch-start').addEventListener('click', confirmChooser);
    $('ch-reciters').addEventListener('change', updateChooserSize);
    $('chooser').addEventListener('click', (e) => { if (e.target === $('chooser')) closeChooser(); });
    document.querySelector('.tab[data-tab="recite"]').addEventListener('click', renderTab);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('chooser').hidden) { closeChooser(); e.stopPropagation(); }
    }, true);
    render();
  }

  window.Recite = {
    // The reader is playing or downloading: app.js does not return to the start screen while it is.
    busy: () => (active && wantPlay) || busy.size > 0,
    // app.js calls this when a page is drawn, so a page that loads mid-recitation shows the gold ayah.
    onPage: (root) => { if (cur && !cur.bism) markIn(root, cur); },
    refreshTab: renderTab,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
