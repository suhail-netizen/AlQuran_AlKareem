// The Live screen: one page with two tabs, Video (TV channels, ../tv/tv.js) and Audio (radio
// stations, radio.js). This file runs the page around them: language, tabs, the no-internet note,
// the Home and language buttons, and the kiosk idle return. Only one broadcast plays at a time.
// Open a tab directly with radio/#video or radio/#audio (the old tv/ address forwards to #video).
// Saved on the tablet (removed only by "Delete my data"): 'live.tab' (the tab last open).
(function () {
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';

  const T = {
    ar: {
      title: 'البث المباشر', subtitle: 'قنوات وإذاعات القرآن الكريم', home: 'الرئيسية',
      tabVideo: 'مرئي', tabAudio: 'مسموع',
      offline: 'لا يوجد اتصال بالإنترنت. البث المباشر يحتاج إلى الإنترنت، وسيعمل عند عودة الاتصال.',
      data: 'يستهلك البث المرئي نحو 0.4 جيجابايت في الساعة من الإنترنت.',
    },
    en: {
      title: 'Live', subtitle: 'Quran TV and radio', home: 'Home',
      tabVideo: 'Watch', tabAudio: 'Listen',
      offline: 'No internet connection. Live broadcasts need the internet and will work again once online.',
      data: 'Watching uses about 0.4 GB of internet data an hour.',
    },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  // ---- Tabs: Video or Audio ----
  // Leaving the Video tab closes the channel (its picture would be hidden). The radio keeps playing
  // on the Video tab until a channel is opened.
  const TABS = ['video', 'audio'];
  let tab = null;
  function show(t, save = true) {
    if (!TABS.includes(t)) t = 'video';
    if (t === tab) return;
    if (tab === 'video' && window.LiveTV) window.LiveTV.close();
    tab = t;
    TABS.forEach((x) => {
      $(`view-${x}`).hidden = x !== t;
      $(`tab-${x}`).setAttribute('aria-selected', x === t ? 'true' : 'false');
    });
    if (save) set('live.tab', t);
    if (location.hash !== `#${t}`) history.replaceState(null, '', `#${t}`);
  }
  TABS.forEach((x) => $(`tab-${x}`).addEventListener('click', () => show(x)));
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  const fromHash = location.hash.slice(1);
  show(TABS.includes(fromHash) ? fromHash : get('live.tab', 'video'), TABS.includes(fromHash));

  // ---- Offline note ----
  function renderOffline() {
    const off = !navigator.onLine;
    document.body.classList.toggle('is-offline', off);
    $('offline').hidden = !off;
  }
  window.addEventListener('offline', renderOffline);
  window.addEventListener('online', renderOffline);
  renderOffline();

  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => {
    set('app.lang', lang === 'ar' ? 'en' : 'ar');
    location.reload();
  });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes, but never while something plays.
  // (No clock screensaver here: it would stop the broadcast.)
  const busy = () => (window.LiveTV && window.LiveTV.busy()) || (window.LiveRadio && window.LiveRadio.busy());
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => {
      clearTimeout(idle);
      idle = setTimeout(() => { if (busy()) reset(); else location.href = '../'; }, IDLE_MIN * 60000);
    };
    ['pointerdown', 'keydown', 'wheel', 'input'].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }
})();
