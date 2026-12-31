// Hadith app: collections in sections (النووية, عمدة الأحكام), one card per hadith, with search.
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
    // عمدة الأحكام (Dec 17 2026): 414 hadith in 19 books, built by tools/build_umdah.py
    { id: 'umdah', file: 'data/umdah.json', name: { ar: 'عمدة الأحكام', en: 'Umdat al-Ahkam' } },
    // بلوغ المرام (Dec 17 2026): 1,577 hadith in 17 books, al-Zuhairi's edition from shamela.ws/book/9111,
    // built by tools/build_bulugh.py. Hadith carry the book's printed number ("label") and the editor's grade.
    { id: 'bulugh', file: 'data/bulugh.json', name: { ar: 'بلوغ المرام', en: 'Bulugh al-Maram' } },
    // موسوعة الأحاديث (Dec 18 2026): HadeethEnc.com by topic, with explanation, benefits and translation.
    // Built by tools/build_hadeethenc.py into data/enc/; drawn by openEnc() below.
    { id: 'enc', enc: true, name: { ar: 'موسوعة الأحاديث', en: 'Hadith Encyclopedia' } },
  ];

  const T = {
    ar: { trShow: 'الترجمة', trHide: 'إخفاء الترجمة', title: 'الحديث الشريف', home: 'الرئيسية', count: (n, x) => `${n} حديثًا${x ? `، منها ${x} من زيادات ابن رجب` : ''}`, countBooks: (n, b) => `${n} حديثًا في ${b} كتابًا`, search: 'ابحث في الأحاديث', num: 'رقم الحديث', go: 'اذهب', range: (a, b) => `الأحاديث ${a}–${b}`, found: (n) => `${n} نتيجة${n > 100 ? '، تظهر أول 100' : ''}`, none: 'لا توجد نتائج', extra: 'زيادة ابن رجب', grade: 'حكم المحقق', err: 'تعذّر تحميل الأحاديث.' },
    en: { trShow: 'Translation', trHide: 'Hide translation', title: 'Al-Hadith As-Shareef', home: 'Home', count: (n, x) => `${n} hadith${x ? `, including ${x} added by Ibn Rajab` : ''}`, countBooks: (n, b) => `${n} hadith in ${b} books`, search: 'Search the hadith (Arabic)', num: 'Hadith no.', go: 'Go', range: (a, b) => `Hadith ${a}–${b}`, found: (n) => `${n} found${n > 100 ? ', showing the first 100' : ''}`, none: 'Nothing found', extra: 'Ibn Rajab addition', grade: "Editor's grade", err: 'Could not load the hadith.' },
  }[lang];

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
  if (KIOSK) document.body.classList.add('kiosk');

  // Search folding (vowel marks ignored, أ/إ/آ/ا, ى/ي, ة/ه as one letter); also the key for English names.
  const fold = (t) => t.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

  // English mode: English names of the كتب and أبواب, and of بلوغ المرام's grades, shown beside the Arabic
  // (data/chapters-en.json, Dec 17 2026). The hadith text stays Arabic.
  let EN = null;
  const enLoad = lang === 'en'
    ? fetch('data/chapters-en.json').then((r) => (r.ok ? r.json() : null)).then((j) => { EN = j; }).catch(() => {})
    : Promise.resolve();
  const enName = (bookName, name) => {
    if (!EN) return '';
    const b = fold(bookName), n = fold(name || bookName);
    return EN.chapters[`${b}|${n}`] || EN.chapters[n] || '';
  };
  // A pill with the English name and the Arabic under it (English mode), or the Arabic alone.
  const pillText = (btn, ar, en) => {
    if (!en) { btn.textContent = ar; return; }
    const e = document.createElement('span'); e.className = 'pill-en'; e.textContent = en; e.lang = 'en'; e.dir = 'ltr';
    const a = document.createElement('span'); a.className = 'pill-ar'; a.textContent = ar; a.lang = 'ar';
    btn.append(e, a);
  };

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

  // A gloss on a word of the hadith (عمدة الأحكام): small, the word explained in the title colour.
  function note(part) {
    const p = el('p', 'gloss');
    p.lang = 'ar'; p.dir = 'rtl';
    part.segs.forEach(([k, t]) => p.append(k === 'p' ? el('b', null, t) : t));
    return p;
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
    // The edition (editor, publisher) is listed on the Credits and sources page only, the one place in
    // the app for credits and references (Suhail, Dec 18 2026).
    intro.append(el('p', 'count', data.books ? T.countBooks(list.length, data.books.length) : T.count(list.length, extras)));

    // Browse: a search box for every section. A short collection (النووية) lists its numbers as stars.
    // A collection in books (عمدة الأحكام, 414 hadith) shows one كتاب at a time: the books as pills, the
    // chosen book's أبواب below them, and a box to go straight to a number.
    const jump = $('jump');
    jump.replaceChildren();
    jump.classList.toggle('books', !!data.books);
    const tools = el('div', 'browse-tools');
    const q = el('input', 'search');
    q.type = 'search'; q.placeholder = T.search; q.setAttribute('aria-label', T.search); q.dir = 'rtl'; q.lang = 'ar';
    tools.append(q);
    let go = null;
    if (data.books) {
      const f = el('form', 'go');
      go = el('input', 'go-num');
      go.type = 'number'; go.inputMode = 'numeric'; go.min = '1'; go.max = String(list.length + 10);
      go.placeholder = T.num; go.setAttribute('aria-label', T.num);
      const gb = el('button', 'go-btn', T.go); gb.type = 'submit';
      f.append(go, gb);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const n = byNumber(parseInt(go.value, 10));
        if (n) { q.value = ''; showHadith(n); go.blur(); }
      });
      tools.append(f);
    }
    jump.append(tools);

    const bookRow = el('div', 'book-row');
    const babRow = el('div', 'bab-row');
    bookRow.dir = babRow.dir = 'rtl';     // Arabic names, also in English mode
    const status = el('p', 'browse-status');
    if (data.books) {
      data.books.forEach((b, i) => {
        const a = el('button', 'book-btn');
        pillText(a, b.name, enName(b.name));
        a.type = 'button'; a.lang = 'ar'; a.dataset.i = String(i);
        a.addEventListener('click', () => { q.value = ''; showBook(i); scrollTo($('jump')); });
        bookRow.append(a);
      });
      jump.append(bookRow, babRow);
    } else {
      list.forEach((h) => {
        const a = el('a', h.extra ? 'extra' : '', String(h.n));
        a.href = `#h${h.n}`;
        a.addEventListener('click', (e) => { e.preventDefault(); if (q.value) { q.value = ''; drawAll(); } scrollTo($(`h${h.n}`)); });
        bookRow.append(a);
      });
      bookRow.className = 'num-row';
      jump.append(bookRow);
    }
    jump.append(status);

    // English heading of each card: its باب (or كتاب), as on the pills.
    if (EN && data.books) data.books.forEach((b) => b.babs.forEach((bb) => {
      const en = enName(b.name, bb.name);
      for (let n = bb.from; n <= bb.to; n++) if (list[n - 1]) list[n - 1].titleEn = en;
    }));
    const cards = $('cards');
    const scrollTo = (e) => { if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const drawCards = (hs) => { cards.replaceChildren(...hs.map((h) => card(h, sec.id))); };
    const drawAll = () => { status.textContent = ''; drawCards(list); };
    const bookOf = (n) => data.books.findIndex((b) => n >= b.from && n <= b.to);
    // بلوغ المرام prints its own numbers ("label": "189–190" for two in one, "203 (أ)" for the editor's
    // additions), so a typed number finds the hadith with that printed number; other books use n.
    const labelOf = (h) => h.label || String(h.n);
    const byNumber = (x) => {
      if (!(x >= 1)) return 0;
      if (!list[0].label) return x <= list.length ? x : 0;
      const h = list.find((k) => { const m = k.label.match(/^(\d+)(?:–(\d+))?/); return x >= +m[1] && x <= +(m[2] || m[1]); });
      return h ? h.n : 0;
    };

    function showBook(i) {
      const b = data.books[i];
      put(`hadith.book.${sec.id}`, String(i));
      bookRow.querySelectorAll('.book-btn').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.i === String(i))));
      babRow.replaceChildren();
      if (b.babs.length > 1 || (b.babs[0] && b.babs[0].name)) {
        b.babs.forEach((bb) => {
          const a = el('button', 'bab-btn');
          pillText(a, bb.name || b.name, enName(b.name, bb.name));
          a.type = 'button'; a.lang = 'ar';
          a.addEventListener('click', () => scrollTo($(`h${bb.from}`)));
          babRow.append(a);
        });
      }
      status.textContent = T.range(labelOf(list[b.from - 1]), labelOf(list[b.to - 1]).replace(/^\d+–/, ''));
      drawCards(list.filter((h) => h.n >= b.from && h.n <= b.to));
    }
    function showHadith(n) {
      showBook(bookOf(n));
      requestAnimationFrame(() => scrollTo($(`h${n}`)));
    }

    // Search ignores vowel marks and the usual spelling variants (أ/إ/آ/ا, ى/ي, ة/ه).
    const plain = new Map(list.map((h) => [h.n, fold([h.title || '', ...h.parts.map((p) => p.t || (p.segs || []).map((x) => x[1]).join(''))].join(' '))]));
    let timer = null;
    q.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const t = fold(q.value.trim());
        if (t.length < 2) {
          if (data.books) showBook(+get(`hadith.book.${sec.id}`, '0') || 0); else drawAll();
          return;
        }
        const words = t.split(' ');
        const hits = list.filter((h) => words.every((w) => plain.get(h.n).includes(w)));
        if (data.books) {
          bookRow.querySelectorAll('.book-btn').forEach((x) => x.setAttribute('aria-pressed', 'false'));
          babRow.replaceChildren();
        }
        status.textContent = hits.length ? T.found(hits.length) : T.none;
        drawCards(hits.slice(0, 100));
      }, 250);
    });

    if (data.books) {
      const saved = parseInt(get(`hadith.book.${sec.id}`, '0'), 10);
      showBook(saved >= 0 && saved < data.books.length ? saved : 0);
    } else drawAll();
  }

  function card(h, secId) {
    const c = el('article', 'card hadith');
    c.id = `h${h.n}`;
    const head = el('header', 'h-head');
    head.dir = 'rtl';
    const num = el('div', 'h-num'); num.append(el('span', null, h.label || String(h.n)));
    num.firstChild.dir = 'ltr';
    if (h.label && h.label.length > 4) num.classList.add('long');
    const title = el('div', 'h-title');
    const h3 = el('h3', null, h.title); h3.lang = 'ar';
    title.append(h3);
    if (h.subtitle) { const s = el('div', 'h-sub', h.subtitle); s.lang = 'ar'; title.append(s); }
    if (h.titleEn) { const s = el('div', 'h-en', h.titleEn); s.lang = 'en'; s.dir = 'ltr'; title.append(s); }
    head.append(num, title);
    if (h.extra) head.append(el('span', 'h-tag', T.extra));
    // بلوغ المرام: the editor's grade (صحيح، حسن، ضعيف …), in the tag's colour for its strength.
    if (h.grade) {
      const g = el('span', `h-tag grade ${/^(صحيح|حسن)/.test(h.grade) ? 'ok' : 'weak'}`, h.grade);
      g.lang = 'ar'; g.title = T.grade;
      const ge = EN && EN.grades[h.grade];
      if (ge) { const s = el('span', 'grade-en', ge); s.lang = 'en'; s.dir = 'ltr'; g.append(s); g.title = `${T.grade}: ${ge}`; }
      head.append(g);
    }
    const body = el('div', 'h-body');
    body.dir = 'rtl';
    h.parts.forEach((p) => {
      if (p.k === 'src') { const s = el('p', 'src', p.t); s.lang = 'ar'; body.append(s); }
      else if (p.k === 'note') body.append(note(p));
      else body.append(...matn(p));
    });
    c.append(head, body);
    const listen = HadithListen.bar(secId, h.n);      // only where a recording has been approved (listen.js)
    if (listen) c.append(listen);
    // English: the hadith stays in Arabic, with a button under it that opens the translation.
    if (lang === 'en' && h.en) c.append(...translation(h.en));
    return c;
  }

  // ---------------------------------------------------------------------------------------------
  // موسوعة الأحاديث (HadeethEnc.com, Dec 18 2026): about 3,500 hadith filed under topics. The section
  // opens on the seven main topics as tiles; a tile opens its sub-topics and the hadith filed there.
  // Each card has the hadith, its grade and who reported it, and buttons for the explanation, the
  // benefits, word meanings and references (data/enc/det-*.json, loaded when a button is pressed).
  // English mode: topic names in English with the Arabic under them, a Translation button, and the
  // explanation and benefits in English where HadeethEnc has them. The words are HadeethEnc's, unchanged,
  // except for the 1,246 hadith it has no English for: their translation is our own (Dec 2026), marked
  // "own" in core-en.json and labelled as ours under the text; their explanation stays in Arabic.
  // ---------------------------------------------------------------------------------------------
  const E = {
    ar: { name: 'موسوعة الأحاديث النبوية', topics: 'الموضوعات', count: (n, k) => `${n} حديثًا في ${k} موضوعات رئيسة`, tile: (n) => `${n} حديثًا`, here: (n) => `أحاديث هذا الموضوع: ${n}`, expl: 'الشرح', bens: 'الفوائد', words: 'معاني الكلمات', refs: 'المراجع', loading: 'جارٍ التحميل…', search: 'ابحث في أحاديث الموسوعة',
      about: [['أحاديث مختارة مشروحة', 'أحاديث نبوية مختارة، لكل حديث درجته ومن رواه، مع شرح ميسّر وفوائد مستنبطة ومعاني الكلمات.'], ['مرتبة على الموضوعات', 'القرآن وعلومه، والحديث وعلومه، والعقيدة، والفقه، والفضائل والآداب، والدعوة، والسيرة؛ ولكل موضوع فروعه.'], ['مترجمة إلى لغات كثيرة', 'تُرجمت الأحاديث وشروحها إلى أكثر من سبعين لغة، ويعرض التطبيق الترجمة الإنجليزية في وضع اللغة الإنجليزية.']] },
    en: { name: 'Encyclopedia of Translated Hadith', topics: 'Topics', count: (n, k) => `${n} hadith in ${k} main topics`, tile: (n) => `${n} hadith`, here: (n) => `Hadith on this topic: ${n}`, expl: 'Explanation', bens: 'Benefits', words: 'Word meanings', refs: 'References', loading: 'Loading…', search: 'Search the encyclopedia',
      own: 'Translated by the Tasāmā team, as HadeethEnc has no English for this hadith yet. It awaits review by a qualified scholar; the Arabic is the original.',
      about: [['Selected hadith, explained', 'Selected Prophetic hadith, each with its grade and who reported it, a plain explanation, lessons drawn from it, and the meanings of its words.'], ['Arranged by topic', "The Qur'an, Hadith, Creed, Fiqh, Virtues and Manners, Da'wah, and the Seerah, each with its sub-topics."], ['Translated into many languages', 'The hadith and their explanations are translated into more than seventy languages; the app shows the English translation in English mode.']] },
  }[lang];
  let ENC = null;
  const encDet = {};
  const encJson = (f) => fetch(`data/enc/${f}`).then((r) => (r.ok ? r.json() : Promise.reject()));

  function openEnc() {
    $('cards').replaceChildren(el('p', 'load-err', E.loading));
    if (ENC) { renderEnc(); return; }
    Promise.all([encJson('index.json'), encJson('core-ar.json'), lang === 'en' ? encJson('core-en.json') : {}])
      .then(([idx, core, coreEn]) => {
        const kids = new Map(), byId = new Map(), pos = new Map(), direct = new Map();
        idx.cats.forEach((c) => {
          byId.set(c.id, c);
          if (!kids.has(c.p)) kids.set(c.p, []);
          kids.get(c.p).push(c);
        });
        core.forEach((h, i) => {
          pos.set(h.id, i);
          h.c.forEach((c) => { if (!direct.has(c)) direct.set(c, []); direct.get(c).push(h); });
        });
        ENC = { idx, core, coreEn, kids, byId, pos, direct, plain: null };
        renderEnc();
      })
      .catch(() => { $('cards').replaceChildren(el('p', 'load-err', T.err)); });
  }

  // Explanation, benefits, words and references for one hadith (its chunk is loaded once).
  function encDetails(id, l) {
    const n = Math.floor(ENC.pos.get(id) / ENC.idx.chunk), f = `det-${l}-${String(n).padStart(2, '0')}.json`;
    if (!encDet[f]) encDet[f] = encJson(f).catch(() => { delete encDet[f]; return {}; });
    return encDet[f].then((d) => d[id] || null);
  }

  function renderEnc() {
    const { idx, kids, byId, direct } = ENC;
    const roots = kids.get(null) || [];
    const intro = $('intro');
    intro.replaceChildren();
    const h2 = el('h2', null, E.name); h2.lang = lang;
    const ul = el('ul', 'about');
    E.about.forEach(([b, t]) => { const li = el('li'); li.append(el('b', null, b), ': ', t); ul.append(li); });
    // HadeethEnc is credited on the Credits and sources page only (one place for all credits; Suhail, Dec 18 2026).
    intro.append(h2, ul, el('p', 'count', E.count(idx.count, roots.length)));

    const jump = $('jump');
    jump.replaceChildren();
    jump.classList.remove('books');
    const tools = el('div', 'browse-tools');
    const q = el('input', 'search');
    q.type = 'search'; q.placeholder = E.search; q.setAttribute('aria-label', E.search);
    q.dir = lang === 'ar' ? 'rtl' : 'auto';
    tools.append(q);
    const crumbs = el('nav', 'crumbs');
    const tiles = el('div', 'topic-tiles');
    const status = el('p', 'browse-status');
    jump.append(tools, crumbs, tiles, status);
    const cards = $('cards');

    const name = (c) => (lang === 'en' && c.en ? c.en : c.ar);
    function show(id) {
      const cat = id ? byId.get(id) : null;
      put('hadith.enc.cat', cat ? id : '');
      // Breadcrumb: Topics › main topic › … › this topic (each one goes back up).
      crumbs.replaceChildren();
      const path = [];
      for (let c = cat; c; c = byId.get(c.p)) path.unshift(c);
      [null, ...path].forEach((c, i) => {
        if (i) crumbs.append(el('span', 'crumb-sep', lang === 'ar' ? '‹' : '›'));
        const b = el('button', 'crumb', c ? name(c) : E.topics);
        b.type = 'button';
        if (i === path.length) b.setAttribute('aria-current', 'page');
        else b.addEventListener('click', () => { q.value = ''; show(c ? c.id : null); });
        crumbs.append(b);
      });
      tiles.replaceChildren(...(kids.get(cat ? cat.id : null) || []).map((c) => {
        const b = el('button', 'topic-tile');
        b.type = 'button';
        const t = el('span', 'tile-name');
        if (lang === 'en' && c.en) pillText(t, c.ar, c.en); else { t.textContent = c.ar; t.lang = 'ar'; }
        b.append(t, el('span', 'tile-count', E.tile(c.n)));
        b.addEventListener('click', () => { show(c.id); scrollTo(crumbs); });
        return b;
      }));
      tiles.classList.toggle('roots', !cat);
      const hs = cat ? direct.get(cat.id) || [] : [];
      status.textContent = hs.length && (kids.get(cat.id) || []).length ? E.here(hs.length) : '';
      cards.replaceChildren(...hs.map(encCard));
    }
    const scrollTo = (e) => { if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

    let timer = null;
    q.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const t = fold(q.value.trim()).toLowerCase();
        if (t.length < 2) { show(get('hadith.enc.cat', '') || null); return; }
        if (!ENC.plain) {
          ENC.plain = new Map(ENC.core.map((h) => {
            const e = ENC.coreEn[h.id];
            return [h.id, fold(`${h.t} ${h.h}${e ? ` ${e.t} ${e.h}` : ''}`).toLowerCase()];
          }));
        }
        const words = t.split(' ');
        const hits = ENC.core.filter((h) => words.every((w) => ENC.plain.get(h.id).includes(w)));
        crumbs.replaceChildren(); tiles.replaceChildren();
        const back = el('button', 'crumb', E.topics); back.type = 'button';
        back.addEventListener('click', () => { q.value = ''; show(null); });
        crumbs.append(back);
        status.textContent = hits.length ? T.found(hits.length) : T.none;
        cards.replaceChildren(...hits.slice(0, 100).map(encCard));
      }, 250);
    });

    const saved = get('hadith.enc.cat', '');
    show(saved && byId.has(saved) ? saved : null);
  }

  // The Prophet's words ("q": [[start, end]] from tools/hadeethenc_colour.py) in the title colour, the rest in
  // the narration colour; the words before his first words go on their own line, as in the other sections.
  function encSegs(t, q) {
    const segs = [];
    let at = 0;
    q.forEach(([a, e]) => {
      if (a > at) segs.push(['c', t.slice(at, a)]);
      segs.push(['p', t.slice(a, e)]);
      at = e;
    });
    if (at < t.length) segs.push(['c', t.slice(at)]);
    if (segs.length > 1 && segs[0][0] === 'c' && segs[1][0] === 'p' && segs[0][1].trim().length < 300 && !segs[0][1].includes('\n')) segs[0][0] = 'n';
    return segs;
  }

  function encCard(h, i) {
    const c = el('article', 'card hadith enc');
    c.id = `e${h.id}`;
    const head = el('header', 'h-head');
    head.dir = 'rtl';
    const num = el('div', 'h-num'); num.append(el('span', null, String(i + 1)));
    const title = el('div', 'h-title');
    const h3 = el('h3', null, h.t); h3.lang = 'ar';
    title.append(h3);
    const en = ENC.coreEn[h.id];
    if (en && en.t) { const s = el('div', 'h-en', en.t); s.lang = 'en'; s.dir = 'ltr'; title.append(s); }
    head.append(num, title);
    if (h.g) {
      const g = el('span', `h-tag grade ${/صحيح|حسن/.test(h.g) && !/ضعيف/.test(h.g) ? 'ok' : 'weak'}`, h.g);
      g.lang = 'ar';
      if (en && en.g) { const s = el('span', 'grade-en', en.g); s.lang = 'en'; s.dir = 'ltr'; g.append(s); }
      head.append(g);
    }
    const body = el('div', 'h-body');
    body.dir = 'rtl';
    body.append(...matn(h.q ? { segs: encSegs(h.h, h.q) } : { t: h.h }));
    if (h.a) { const s = el('p', 'src', h.a); s.lang = 'ar'; body.append(s); }
    c.append(head, body);
    // Not saved ahead on kiosk tablets (about 3,500 recordings): each one is kept once it has been heard.
    const listen = HadithListen.bar('enc', Number(h.id));
    if (listen) c.append(listen);

    // Buttons under the hadith; each opens its own box below (more than one can be open).
    const bar = el('div', 'tr-bar enc-bar');
    const boxes = el('div', 'enc-boxes');
    const add = (label, fill) => {
      const b = el('button', 'tr-btn', label);
      b.type = 'button'; b.setAttribute('aria-expanded', 'false');
      let box = null;
      b.addEventListener('click', () => {
        if (!box) {
          box = el('section', 'enc-box');
          box.append(el('h4', 'enc-box-title', label), el('p', 'enc-wait', E.loading));
          boxes.append(box);
          fill(box);
        } else box.hidden = !box.hidden;
        b.setAttribute('aria-expanded', String(!box.hidden));
      });
      bar.append(b);
    };
    const inLang = (box, isEn) => { box.lang = isEn ? 'en' : 'ar'; box.dir = isEn ? 'ltr' : 'rtl'; };
    const done = (box) => { const w = box.querySelector('.enc-wait'); if (w) w.remove(); };
    if (lang === 'en' && en) {
      add(T.trShow, (box) => {
        inLang(box, true); done(box);
        box.append(el('p', 'enc-text', en.h));
        if (en.a) box.append(el('p', 'tr-src', en.a));
        // HadeethEnc has no English for about 1,250 of its hadith; those carry our own translation.
        if (en.own) box.append(el('p', 'tr-rel', E.own));
      });
    }
    // Explanation and benefits: English where HadeethEnc has it (English mode), otherwise Arabic.
    const both = (id) => Promise.all([encDetails(id, 'ar'), lang === 'en' && en ? encDetails(id, 'en') : null]);
    add(E.expl, (box) => both(h.id).then(([a, e]) => {
      const isEn = !!(e && e.x); inLang(box, isEn); done(box);
      box.append(el('p', 'enc-text', isEn ? e.x : (a && a.x) || ''));
    }));
    add(E.bens, (box) => both(h.id).then(([a, e]) => {
      const isEn = !!(e && e.b && e.b.length); inLang(box, isEn); done(box);
      const ul = el('ul', 'about enc-list');
      ((isEn ? e.b : a && a.b) || []).forEach((t) => ul.append(el('li', null, t)));
      box.append(ul);
    }));
    if (h.w) {
      add(E.words, (box) => encDetails(h.id, 'ar').then((a) => {
        inLang(box, false); done(box);
        const dl = el('dl', 'enc-words');
        ((a && a.w) || []).forEach(([w, m]) => dl.append(el('dt', null, w), el('dd', null, m)));
        box.append(dl);
      }));
    }
    add(E.refs, (box) => encDetails(h.id, 'ar').then((a) => {
      inLang(box, false); done(box);
      box.append(el('p', 'enc-text enc-refs', (a && a.r) || ''));
    }));
    c.append(bar, boxes);
    return c;
  }

  function open(id) {
    const sec = SECTIONS.find((s) => s.id === id) || SECTIONS[0];
    put('hadith.section', sec.id);
    document.querySelectorAll('.sec-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === sec.id)));
    if (sec.enc) { openEnc(); return; }
    Promise.all([fetch(sec.file), enLoad, HadithListen.ready])
      .then(([r]) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { render(sec, d); $('content').scrollTop = 0; HadithListen.save(sec.id); })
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

  $('home-btn').addEventListener('click', () => { Nav.home(); });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => { put('app.lang', lang === 'ar' ? 'en' : 'ar'); location.reload(); });
  document.addEventListener('contextmenu', (e) => { if (KIOSK) e.preventDefault(); });

  // Kiosk: back to the start screen after the usual idle minutes.
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { Nav.sleep(); }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel', 'scroll', 'hadith-listening'].forEach((ev) => document.addEventListener(ev, reset, { passive: true, capture: true }));
    reset();
  }
})();
