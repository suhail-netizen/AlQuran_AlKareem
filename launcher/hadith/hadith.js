// Hadith app: collections in sections, one card per hadith.
// Each section's text is in data/<id>.json, built by tools/build_hadith.py from source_data/hadith/.
// To add a section: build its JSON the same way and add it to SECTIONS below.
// The hadith text is Arabic in both languages; only the screen's labels change.
(function () {
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';

  const SECTIONS = [
    { id: 'nawawi', file: 'data/nawawi.json', name: { ar: 'الأربعون النووية', en: "An-Nawawi's Forty" } },
    // A website shown inside the app (Dec 17 2026): the Dorar al-Saniyyah hadith encyclopedia.
    { id: 'dorar', site: 'https://dorar.net/hadith', name: { ar: 'الموسوعة الحديثية (الدرر السنية)', en: 'Hadith Encyclopedia (Dorar)' } },
  ];

  const T = {
    ar: { trShow: 'الترجمة', trHide: 'إخفاء الترجمة', title: 'الحديث الشريف', home: 'الرئيسية', count: (n, x) => `${n} حديثًا${x ? `، منها ${x} من زيادات ابن رجب` : ''}`, extra: 'زيادة ابن رجب', err: 'تعذّر تحميل الأحاديث.', reload: 'إعادة التحميل', siteHome: 'بداية الموسوعة', offline: 'هذه الموسوعة موقع على الإنترنت، وتحتاج إلى اتصال. تحقق من الشبكة ثم أعد المحاولة.', direct: 'إن لم تظهر الصفحة، افتحها كاملة', via: 'موقع الدرر السنية (dorar.net)' },
    en: { trShow: 'Translation', trHide: 'Hide translation', title: 'Hadith', home: 'Home', count: (n, x) => `${n} hadith${x ? `, including ${x} added by Ibn Rajab` : ''}`, extra: 'Ibn Rajab addition', err: 'Could not load the hadith.', reload: 'Reload', siteHome: 'Encyclopedia home', offline: 'This encyclopedia is a website and needs an internet connection. Check the network and try again.', direct: 'If the page does not show, open it in full', via: 'Dorar al-Saniyyah website (dorar.net)' },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // A matn paragraph. Only the Prophet's words are in the title colour (.q); the narrator, a companion's
  // question, Jibril, a later saying are in the narration colour (.nr). The words are not changed.
  // Plain text: the narration («عن فلان قال:») before the first « goes on its own line above, the words
  // from the first « to the last » are the Prophet's, and anything after is narration again.
  // Hadith with `segs` (build_hadith.py PROPHET) say who speaks, piece by piece.
  function matn(part) {
    const out = [];
    const p = el('p', 'matn');
    p.lang = 'ar'; p.dir = 'rtl';
    const narrLine = (t) => { const n = el('p', 'narr', t.trim()); n.lang = 'ar'; n.dir = 'rtl'; out.push(n); };
    if (part.segs) {
      part.segs.forEach(([k, t], i) => {
        if (i === 0 && k === 'n') return narrLine(t);
        p.append(el('span', k === 'p' ? 'q' : 'nr', t));
      });
    } else {
      const t = part.t, a = t.indexOf('«'), b = t.lastIndexOf('»');
      if (a >= 0 && b > a) {
        const lead = t.slice(0, a).trim();
        if (lead) narrLine(lead);
        p.append(el('span', 'q', t.slice(a, b + 1)));
        if (t.slice(b + 1).trim()) p.append(el('span', 'nr', t.slice(b + 1)));
      } else {
        p.textContent = t;
      }
    }
    out.push(p);
    return out;
  }

  // English text where ⟦ ⟧ mark the Prophet's words (bold on the source site): those go in the title colour.
  function enPara(cls, t) {
    const p = el('p', cls);
    t.split(/(⟦[^⟧]*⟧)/).forEach((x) => {
      if (x.startsWith('⟦')) p.append(el('span', 'q', x.slice(1, -1)));
      else if (x) p.append(x);
    });
    return p;
  }

  function translation(en) {
    const bar = el('div', 'tr-bar');
    const btn = el('button', 'tr-btn', T.trShow);
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    bar.append(btn);
    const box = el('div', 'tr');
    box.lang = 'en'; box.dir = 'ltr'; box.hidden = true;
    box.append(el('h4', 'tr-title', en.title));
    en.parts.forEach((p) => box.append(enPara(p.k === 'narr' ? 'tr-narr' : p.k === 'src' ? 'tr-src' : 'tr-text', p.t)));
    if (en.rel) box.append(el('p', 'tr-rel', en.rel));
    btn.addEventListener('click', () => {
      box.hidden = !box.hidden;
      btn.textContent = box.hidden ? T.trShow : T.trHide;
      btn.setAttribute('aria-expanded', String(!box.hidden));
    });
    return [bar, box];
  }

  function render(sec, data) {
    const list = data.hadith;
    const extras = list.filter((h) => h.extra).length;

    const intro = $('intro');
    intro.replaceChildren();
    const h2 = el('h2', null, data.name.ar); h2.lang = 'ar';
    intro.append(h2, el('p', 'by', data.author[lang]));
    if (data.intro && data.intro.length) {
      const ul = el('ul', 'about');
      data.intro.forEach((i) => {
        const li = el('li');
        li.append(el('b', null, i.head[lang]), document.createTextNode(lang === 'ar' ? ': ' : ': '), i.text[lang]);
        ul.append(li);
      });
      intro.append(ul);
    }
    intro.append(el('p', 'count', T.count(list.length, extras)));

    const jump = $('jump');
    jump.replaceChildren();
    list.forEach((h) => {
      const a = el('a', h.extra ? 'extra' : '', String(h.n));
      a.href = `#h${h.n}`;
      a.addEventListener('click', (e) => { e.preventDefault(); $(`h${h.n}`).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      jump.append(a);
    });

    const cards = $('cards');
    cards.replaceChildren();
    list.forEach((h) => {
      const card = el('article', 'card hadith');
      card.id = `h${h.n}`;
      const head = el('header', 'h-head');
      head.dir = 'rtl';
      const num = el('div', 'h-num'); num.append(el('span', null, String(h.n)));
      const title = el('div', 'h-title');
      const h3 = el('h3', null, h.title); h3.lang = 'ar';
      title.append(h3);
      if (h.subtitle) { const s = el('div', 'h-sub', h.subtitle); s.lang = 'ar'; title.append(s); }
      head.append(num, title);
      if (h.extra) head.append(el('span', 'h-tag', T.extra));
      const body = el('div', 'h-body');
      body.dir = 'rtl';
      h.parts.forEach((p) => {
        if (p.k === 'src') { const s = el('p', 'src', p.t); s.lang = 'ar'; body.append(s); }
        else body.append(...matn(p));
      });
      card.append(head, body);
      // English: the hadith stays in Arabic, with a button under it that opens the translation.
      if (lang === 'en' && h.en) card.append(...translation(h.en));
      cards.append(card);
    });
  }

  // A website section: the site in a frame under the section tabs, with Reload and Home buttons.
  // sandbox: scripts, forms and its own cookies work; opening new windows or taking over the app's page does not.
  // Touches inside a cross-origin frame can't be seen from here, so the kiosk idle return is off while it is open.
  let siteIdleOff = false;
  function renderSite(sec) {
    siteIdleOff = true;
    const box = $('site');
    box.replaceChildren();
    const tools = el('div', 'site-tools');
    const reload = el('button', 'tool-btn', T.reload); reload.type = 'button';
    const home = el('button', 'tool-btn', T.siteHome); home.type = 'button';
    const via = el('span', 'site-via', T.via); via.lang = 'ar';
    tools.append(reload, home, via);
    const frame = el('div', 'site-frame');
    const msg = el('p', 'load-err', T.offline);
    const direct = el('button', 'tool-btn site-direct', T.direct); direct.type = 'button';
    let f = null;
    const load = () => {
      msg.hidden = navigator.onLine;
      if (f) f.remove();
      if (!navigator.onLine) return;
      f = document.createElement('iframe');
      f.src = sec.site; f.title = sec.name[lang];
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-presentation');
      f.setAttribute('allow', 'fullscreen; autoplay; clipboard-write');
      f.allowFullscreen = true;
      f.referrerPolicy = 'no-referrer';
      frame.append(f);
    };
    reload.addEventListener('click', load);
    home.addEventListener('click', load);
    direct.addEventListener('click', () => { location.href = sec.site; });
    window.addEventListener('online', load);
    window.addEventListener('offline', load);
    box.append(tools, frame, msg, direct);
    load();
  }

  function open(id) {
    const sec = SECTIONS.find((s) => s.id === id) || SECTIONS[0];
    put('hadith.section', sec.id);
    document.querySelectorAll('.sec-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === sec.id)));
    const isSite = !!sec.site;
    document.body.classList.toggle('site-mode', isSite);
    ['intro', 'jump', 'cards'].forEach((x) => { $(x).hidden = isSite; });
    $('site').hidden = !isSite;
    if (isSite) { renderSite(sec); return; }
    siteIdleOff = false;
    $('site').replaceChildren();
    fetch(sec.file)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => render(sec, d))
      .catch(() => { $('cards').replaceChildren(el('p', 'load-err', T.err)); });
  }

  const nav = $('sections');
  SECTIONS.forEach((s) => {
    const b = el('button', 'sec-btn', s.name[lang]);
    b.type = 'button'; b.dataset.id = s.id; b.setAttribute('role', 'tab');
    b.addEventListener('click', () => open(s.id));
    nav.append(b);
  });
  open(get('hadith.section', SECTIONS[0].id));

  $('home-btn').addEventListener('click', () => { location.href = '../#menu'; });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => { put('app.lang', lang === 'ar' ? 'en' : 'ar'); location.reload(); });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes.
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { if (siteIdleOff) return reset(); location.href = '../'; }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel', 'scroll'].forEach((ev) => document.addEventListener(ev, reset, { passive: true, capture: true }));
    reset();
  }
})();
