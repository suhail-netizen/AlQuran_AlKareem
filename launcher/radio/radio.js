// Radio app: Saudi Quran Radio first, then the MP3Quran.net stations, with favourites.
// Language and kiosk mode come from the start screen. Saved on the tablet (removed only by
// "Delete my data"): 'radio.last' (last station), 'radio.favs' (favourites), 'radio.volume', 'radio.cat'.
(function () {
  const R = window.Radio;
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';

  const T = {
    ar: {
      title: 'الإذاعة', subtitle: 'القرآن الكريم والمحتوى الإسلامي', home: 'الرئيسية',
      favs: 'المفضلة', all: 'كل المحطات', search: 'ابحث عن قارئ أو محطة', allCats: 'الكل',
      play: 'تشغيل', stop: 'إيقاف', addFav: 'أضف إلى المفضلة', removeFav: 'أزل من المفضلة',
      ready: 'اضغط للتشغيل', connecting: 'جارٍ الاتصال…', playing: 'يُبث الآن', live: 'بث مباشر',
      failed: 'هذه المحطة لا تعمل الآن. جرّب محطة أخرى أو أعد المحاولة لاحقًا.',
      offline: 'لا يوجد اتصال بالإنترنت. الإذاعة تحتاج إلى الإنترنت، وستعمل عند عودة الاتصال.',
      loading: 'جارٍ تحميل قائمة المحطات…', listFailed: 'تعذّر تحميل قائمة المحطات. تظهر الآن إذاعة القرآن الكريم فقط.', listOffline: 'ستظهر قائمة المحطات كاملة عند الاتصال بالإنترنت.',
      none: 'لا توجد محطات بهذا الاسم.',
      srcSaudiName: 'هيئة الإذاعة والتلفزيون السعودية، بث مباشر (stream.radiojar.com)',
      srcMp3: (host) => `MP3Quran.net، بث متواصل (${host})`,
      sourceTitle: 'مصدر المحطات', srcSaudi: 'إذاعة القرآن الكريم', srcSaudiText: 'البث المباشر لإذاعة القرآن الكريم من هيئة الإذاعة والتلفزيون في المملكة العربية السعودية، عبر الرابط الذي تنشره MP3Quran.net.',
      srcOthers: 'المحطات الأخرى', srcOthersText: 'إذاعات موقع MP3Quran.net المجانية: قرّاء وروايات وتفسير وأذكار وترجمات، تُبث على مدار الساعة.',
      srcList: 'قائمة المحطات', srcListText: (n, t) => `${n} محطة من MP3Quran.net (API v4)، آخر تحديث على الجهاز ${t}.`, srcListNone: 'لم تُحمَّل بعد.',
      srcNeeds: 'الاتصال', srcNeedsText: 'تحتاج الإذاعة إلى الإنترنت. لا يُحفظ أي صوت على الجهاز.',
    },
    en: {
      title: 'Radio', subtitle: 'Quran and Islamic content', home: 'Home',
      favs: 'Favourites', all: 'All stations', search: 'Search for a reciter or station', allCats: 'All',
      play: 'Play', stop: 'Stop', addFav: 'Add to favourites', removeFav: 'Remove from favourites',
      ready: 'Tap to play', connecting: 'Connecting…', playing: 'Playing now', live: 'Live',
      failed: 'This station is not working right now. Try another station or try again later.',
      offline: 'No internet connection. The radio needs the internet and will work again once online.',
      loading: 'Loading the station list…', listFailed: 'Could not load the station list. Only Saudi Quran Radio is shown for now.', listOffline: 'The full station list will show once the tablet is online.',
      none: 'No stations with that name.',
      srcSaudiName: 'Saudi Broadcasting Authority, live (stream.radiojar.com)',
      srcMp3: (host) => `MP3Quran.net, non-stop stream (${host})`,
      sourceTitle: 'Where the stations come from', srcSaudi: 'Saudi Quran Radio', srcSaudiText: 'The live broadcast of the Holy Quran Radio of the Saudi Broadcasting Authority, through the stream link published by MP3Quran.net.',
      srcOthers: 'Other stations', srcOthersText: 'The free radio stations of MP3Quran.net: reciters, riwayat, tafsir, adhkar and translations, streaming around the clock.',
      srcList: 'Station list', srcListText: (n, t) => `${n} stations from MP3Quran.net (API v4), last updated on this tablet ${t}.`, srcListNone: 'Not loaded yet.',
      srcNeeds: 'Connection', srcNeedsText: 'The radio needs the internet. No audio is saved on the tablet.',
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  $('search').placeholder = T.search;
  if (KIOSK) document.body.classList.add('kiosk');

  const audio = $('audio');
  let list = R.cached();
  let all = R.stations(list);
  let current = all.find((s) => s.key === get('radio.last')) || all[0];
  let state = 'ready';            // ready | connecting | playing | failed
  let wantPlay = false;           // the user pressed play (retry when the connection comes back)
  let cat = get('radio.cat', 'all');
  let favs = R.favs();

  const name = (s) => R.name(s, lang);
  const host = (s) => { try { return new URL(s.url).host; } catch (e) { return ''; } };
  function subText(s) {
    const parts = [];
    if (s.live) parts.push(T.live);
    else parts.push(R.catName(s.cat, lang));
    if (s.rw && (s.rw[lang] || s.rw.ar)) parts.push(s.rw[lang] || s.rw.ar);
    return parts.filter(Boolean).join(' · ');
  }
  const srcText = (s) => (s.live ? T.srcSaudiName : T.srcMp3(host(s)));
  const isFav = (s) => favs.includes(s.key);
  const when = (ms) => new Date(ms).toLocaleString(lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

  // ---- Player ----
  function setState(s) {
    state = s;
    document.body.dataset.state = s;
    const off = !navigator.onLine;
    $('np-state').textContent = off && s !== 'playing' ? '' : { ready: T.ready, connecting: T.connecting, playing: T.playing, failed: T.failed }[s];
    $('np-state').classList.toggle('bad', s === 'failed');
    $('play').setAttribute('aria-label', s === 'playing' || s === 'connecting' ? T.stop : T.play);
    $('play').disabled = off && s !== 'playing' && s !== 'connecting';
    markCurrent();
  }
  function showCurrent() {
    $('np-name').textContent = name(current);
    $('np-sub').textContent = subText(current);
    $('np-src').textContent = srcText(current);
    const f = isFav(current);
    $('np-fav').classList.toggle('on', f);
    $('np-fav').setAttribute('aria-label', f ? T.removeFav : T.addFav);
    $('np-fav').setAttribute('aria-pressed', f ? 'true' : 'false');
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: name(current), artist: subText(current), album: T.title, artwork: [{ src: new URL('icon.svg', location.href).href, sizes: '192x192', type: 'image/svg+xml' }] }); } catch (e) { /* ignore */ }
    }
  }
  function play() {
    if (!navigator.onLine) { showOffline(); return; }
    wantPlay = true;
    setState('connecting');
    audio.src = current.url;
    const p = audio.play();
    if (p && p.catch) p.catch((e) => { if (e && e.name !== 'AbortError') fail(); });
  }
  function stop() {
    wantPlay = false;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();                 // a live stream keeps downloading until the source is cleared
    setState('ready');
  }
  function fail() {
    audio.removeAttribute('src');
    setState(navigator.onLine ? 'failed' : 'ready');
    showOffline();
  }
  function choose(s) {
    const same = s.key === current.key;
    current = s;
    showCurrent();
    if (same && (state === 'playing' || state === 'connecting')) { stop(); return; }
    play();
  }
  audio.addEventListener('playing', () => { set('radio.last', current.key); setState('playing'); });
  audio.addEventListener('waiting', () => { if (wantPlay) setState('connecting'); });
  audio.addEventListener('error', () => { if (wantPlay && audio.getAttribute('src')) fail(); });
  $('play').addEventListener('click', () => { if (state === 'playing' || state === 'connecting') stop(); else play(); });
  $('np-fav').addEventListener('click', () => toggleFav(current));
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.setActionHandler('play', play); navigator.mediaSession.setActionHandler('pause', stop); navigator.mediaSession.setActionHandler('stop', stop); } catch (e) { /* ignore */ }
  }

  // Volume (kept on the tablet).
  const vol = parseInt(get('radio.volume', '80'), 10);
  $('volume').value = Number.isFinite(vol) ? vol : 80;
  audio.volume = $('volume').value / 100;
  $('volume').addEventListener('input', () => { audio.volume = $('volume').value / 100; set('radio.volume', $('volume').value); });

  // ---- Offline ----
  function showOffline() {
    const off = !navigator.onLine;
    $('offline').hidden = !off;
    document.body.classList.toggle('is-offline', off);
    setState(state);
  }
  window.addEventListener('offline', showOffline);
  window.addEventListener('online', () => {
    showOffline();
    if (wantPlay && state !== 'playing') play();     // carry on where it stopped
    refreshList(false);
  });

  // ---- Favourites ----
  function toggleFav(s) {
    favs = isFav(s) ? favs.filter((k) => k !== s.key) : [...favs, s.key];
    set('radio.favs', JSON.stringify(favs));
    showCurrent();
    renderLists();
  }

  // ---- Lists ----
  function row(s) {
    const li = document.createElement('li');
    li.dataset.key = s.key;
    li.innerHTML = `<button class="st" type="button"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="st-text"><span class="st-name"></span><span class="st-sub"></span></span></button>
      <button class="fav" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg></button>`;
    li.querySelector('.st-name').textContent = name(s);
    li.querySelector('.st-sub').textContent = subText(s);
    if (s.live) li.classList.add('live');
    const f = li.querySelector('.fav');
    f.classList.toggle('on', isFav(s));
    f.setAttribute('aria-label', `${isFav(s) ? T.removeFav : T.addFav}: ${name(s)}`);
    f.setAttribute('aria-pressed', isFav(s) ? 'true' : 'false');
    li.querySelector('.st').addEventListener('click', () => choose(s));
    f.addEventListener('click', () => toggleFav(s));
    return li;
  }
  function markCurrent() {
    document.querySelectorAll('.stations li').forEach((li) => {
      const on = li.dataset.key === current.key;
      li.classList.toggle('current', on);
      li.classList.toggle('playing', on && state === 'playing');
      li.classList.toggle('connecting', on && state === 'connecting');
    });
  }
  function renderChips() {
    const present = new Set(all.map((s) => s.cat));
    const cats = [['all', T.allCats], ...R.CATS.filter((c) => present.has(c[0])).map((c) => [c[0], R.catName(c[0], lang)])];
    if (!cats.some((c) => c[0] === cat)) cat = 'all';
    const box = $('chips');
    box.replaceChildren();
    cats.forEach(([code, label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = label;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', code === cat ? 'true' : 'false');
      b.addEventListener('click', () => { cat = code; set('radio.cat', code); renderChips(); renderLists(); });
      box.appendChild(b);
    });
  }
  const fold = (s) => String(s || '').toLowerCase().replace(/[ً-ْٰ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  function renderLists() {
    const fl = $('fav-list');
    fl.replaceChildren();
    const favStations = favs.map((k) => all.find((s) => s.key === k)).filter(Boolean);
    favStations.forEach((s) => fl.appendChild(row(s)));
    $('fav-card').hidden = !favStations.length;

    const q = fold($('search').value.trim());
    const shown = all.filter((s) => (cat === 'all' || s.cat === cat)
      && (!q || fold(s.ar).includes(q) || fold(s.en).includes(q) || fold(s.rw && s.rw.en).includes(q) || fold(s.rw && s.rw.ar).includes(q)));
    const ul = $('list');
    ul.replaceChildren();
    shown.forEach((s) => ul.appendChild(row(s)));
    const msg = $('list-msg');
    if (!list) { msg.textContent = navigator.onLine ? T.loading : T.listOffline; msg.hidden = false; }
    else if (!shown.length) { msg.textContent = T.none; msg.hidden = false; }
    else msg.hidden = true;
    markCurrent();
  }
  $('search').addEventListener('input', renderLists);

  function showSource() {
    $('s-list').textContent = list ? T.srcListText(list.stations.length, when(list.fetched)) : T.srcListNone;
  }

  async function refreshList(force) {
    const before = list && list.fetched;
    const got = await R.load(force);
    if (!got && !list && navigator.onLine) { $('list-msg').textContent = T.listFailed; $('list-msg').hidden = false; return; }
    if (got && got.fetched !== before) {
      list = got;
      all = R.stations(list);
      current = (state === 'ready' && all.find((s) => s.key === get('radio.last'))) || all.find((s) => s.key === current.key) || current;
      showCurrent(); renderChips(); renderLists(); showSource();
    }
  }

  showCurrent();
  renderChips();
  renderLists();
  showSource();
  showOffline();
  setState('ready');
  refreshList(false);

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
