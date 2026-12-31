// ------------------------------------------------------------------
// Scholars' review of the hadith readings (Suhail, 31 Dec 2026): sign in with name and contact, take a set
// of 25 hadith, listen, mark each reading correct or not, tap the wrong words, comment.
//  - Link: /review/hadith/#k=<key>; the key is remembered on the device. Server: worker/index.js.
//  - Sets and texts: data/, built by tools/build_review_sets.py. Only recordings listed in the Hadith app's
//    data/audio.json are shown, so newly published ones join by themselves.
//  - Each visit opens on what nobody has reviewed yet; «الكل» shows everything.
//  - Answers are saved as they are given. Without a connection they wait on the device and are sent later.
// ------------------------------------------------------------------
(() => {
  const AUDIO = 'https://audio.mutasami.sa/hadith/';
  const KINDS = ['تشكيل', 'نطق', 'وقف', 'كلمة ناقصة أو زائدة', 'النص المكتوب'];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const main = document.getElementById('main');
  const statusEl = document.getElementById('status');
  // el('p.mut', { attrs }, ...children): text is always set as text, never as HTML
  const el = (tag, props = {}, ...kids) => {
    const [name, ...cls] = tag.split('.');
    const e = document.createElement(name);
    if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== 'list') e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return e;
  };

  const fromLink = /[#&]k=([A-Za-z0-9]+)/.exec(location.hash);
  if (fromLink) put('review.key', fromLink[1]);
  const key = fromLink ? fromLink[1] : get('review.key');
  let id = get('review.id');
  let books = [];                 // [{ id, ar, v: audio folder, sets: [{ id, n, c, q }] }]
  const texts = {};               // book → { n: { l, t, c, p } }
  let state = null;
  let done = new Map();           // 'book:n' → { own, other }: reviewed by me, by someone else
  let claims = new Map();         // set → { own, stale }
  const mine = new Map();         // 'book:n' → my answer
  let filter = 'todo';
  let open = null;                // the set on screen

  // ---- Server ----
  async function api(op, body) {
    const r = await fetch(`api/${op}`, {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { 'X-Key': key || '', 'X-Reviewer': id || '', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || r.status), { status: r.status, data });
    return data;
  }
  function take(s) {
    state = s;
    done = new Map(s.done.map(([b, n, own, other]) => [`${b}:${n}`, { own: !!own, other: !!other }]));
    claims = new Map(s.claims.map(([sid, own, stale]) => [sid, { own: !!own, stale: !!stale }]));
    for (const a of s.mine) if (!pending[`${a.book}:${a.n}`]) mine.set(`${a.book}:${a.n}`, a);
    for (const [k, a] of mine) count(k, a);     // what I have just answered counts before the server lists it
  }
  const count = (k, a) => done.set(k, { other: !!(done.get(k) || {}).other, own: !!a.verdict });

  // ---- Saving: answers wait in localStorage until the server has them ----
  const PEND = () => `review.pending.${id}`;
  let pending = {};
  let sending = false, retry = 0;
  const loadPending = () => {
    try { pending = JSON.parse(get(PEND()) || '{}'); } catch (e) { pending = {}; }
    for (const [k, a] of Object.entries(pending)) mine.set(k, a);
  };
  function queue(a) {
    pending[`${a.book}:${a.n}`] = { ...a };
    put(PEND(), JSON.stringify(pending));
    mark(a, 'جارٍ الحفظ…');
    clearTimeout(retry);
    retry = setTimeout(send, 600);
  }
  async function send() {
    if (sending) return;
    sending = true;
    let wait = 0;
    try {
      for (let k; (k = Object.keys(pending)[0]);) {
        const a = pending[k];
        try { await api('answer', a); } catch (e) {
          if (e.status !== 400) throw e;          // an answer the server cannot read would block the rest
        }
        if (pending[k] === a) { delete pending[k]; mark(a, '✓ حُفظ'); }
        put(PEND(), JSON.stringify(pending));
      }
      say('');
    } catch (e) {
      if (e.status === 401 || e.status === 403) say('تعذّر الحفظ، لأن الرابط أو الدخول لم يعد صالحًا. إجاباتكم محفوظة على هذا الجهاز، ونرجو إبلاغ من أرسل الرابط.');
      else { say('لا يوجد اتصال. إجاباتكم محفوظة على هذا الجهاز وستُرسل عند عودة الاتصال.'); wait = 8000; }
    }
    sending = false;
    if (wait) { clearTimeout(retry); retry = setTimeout(send, wait); }
  }
  const mark = (a, t) => { const s = document.getElementById(`s-${a.book}-${a.n}`); if (s) s.textContent = t; };
  const say = (t) => { statusEl.textContent = t; statusEl.hidden = !t; };
  window.addEventListener('online', send);

  // ---- Helpers ----
  const bookOf = (set) => books.find((b) => set.id.startsWith(`${b.id}-`));
  const isDone = (b, n) => { const d = done.get(`${b.id}:${n}`); return !!d && (d.own || d.other); };
  const left = (b, set) => set.n.filter((n) => !isDone(b, n));
  const plain = (s) => s.replace(/[\u064b-\u0652\u0670]/g, '');
  const range = (set) => {
    const f = (n) => (set.l && set.l[n]) || String(n);           // the printed number
    return set.n.length === 1 ? f(set.n[0]) : `${f(set.n[0]).split('–')[0]} إلى ${f(set.n[set.n.length - 1]).split('–').pop()}`;
  };
  const whoEl = () => { document.getElementById('who').textContent = state ? state.name : ''; };

  // ---- Introduction: the books, with what is ready now, and the steps ----
  const ABOUT = {
    nawawi: 'للإمام النووي، مع زيادات ابن رجب',
    umdah: 'للحافظ عبد الغني المقدسي',
    bulugh: 'للحافظ ابن حجر العسقلاني',
    enc: 'مرتبة على 7 موضوعات رئيسية',
  };
  const num = (n) => `${n.toLocaleString('en')} ${n % 100 >= 3 && n % 100 <= 10 ? 'أحاديث' : n % 100 >= 11 ? 'حديثًا' : 'حديث'}`;
  const booksList = () => el('ol', {}, ...books.map((b) => {
    const ready = b.sets.reduce((t, x) => t + x.n.length, 0);
    return el('li', {}, el('b', { textContent: b.ar }), `، ${ABOUT[b.id] ? `${ABOUT[b.id]}: ` : ''}${num(b.total)}`,
      ready < b.total ? `، المتاح منها الآن ${ready.toLocaleString('en')}، والباقي يُضاف قريبًا.` : '.');
  }));
  const later = () => (books.some((b) => b.id === 'enc') ? null : el('p', { textContent: 'ويُضاف لاحقًا: موسوعة الأحاديث النبوية، مرتبة على 7 موضوعات رئيسية: 3,574 حديثًا.' }));
  const steps = () => el('ol', {}, ...[
    'سجّلوا الاسم ووسيلة التواصل، ثم اضغطوا «دخول».',
    'اختاروا مجموعة لم تُراجع بعد واضغطوا «ابدأ المراجعة». في كل مجموعة نحو 25 حديثًا.',
    'استمعوا إلى الحديث مع قراءة نصه، ثم اختاروا «القراءة صحيحة» أو «تحتاج إلى تصحيح».',
    'عند وجود خطأ، المسوا الكلمة الخاطئة في النص، واختاروا نوع الخطأ، واكتبوا ملاحظتكم في خانة التعليق.',
    'تُحفظ إجاباتكم مباشرة، ويمكنكم التوقف والعودة لإكمالها في أي وقت.',
  ].map((t) => el('li', { textContent: t })));

  // ---- Progress: everyone's together, and my own; never anyone else's ----
  const share = (n, of) => { const p = (n / of) * 100; return !n ? '0%' : p < 1 ? 'أقل من 1%' : `${Math.floor(p)}%`; };
  function progress() {
    const keys = books.flatMap((b) => b.sets.flatMap((s) => s.n.map((n) => `${b.id}:${n}`)));
    const all = keys.length, me = keys.filter((k) => (done.get(k) || {}).own).length;
    const n = keys.filter((k) => { const d = done.get(k); return d && (d.own || d.other); }).length;
    const fig = (v, t) => el('div', {}, el('b', { textContent: v }), t);
    return el('section.card.progress', {}, el('h2', { textContent: 'تقدم العمل' }),
      el('div.meter', { 'aria-hidden': 'true' }, el('i', { style: `width:${(n / all) * 100}%` })),
      el('div.nums', {},
        fig(share(n, all), 'نسبة الإنجاز'),
        fig(n.toLocaleString('en'), `روجع من ${num(all)}`),
        fig((all - n).toLocaleString('en'), 'بقي للمراجعة'),
        fig(me.toLocaleString('en'), 'راجعتموه أنتم')),
      el('p', { textContent: n === all ? 'اكتملت مراجعة الأحاديث المتاحة، جزاكم الله خيرًا.' : me ? 'جزاكم الله خيرًا على ما أنجزتم.' : 'كل حديث تراجعونه يقرّب العمل من تمامه.' }));
  }

  // ---- Sign in ----
  async function joinView() {
    // the lists come first, so that the form does not move while someone types; without them only the steps are shown
    await Promise.race([loadBooks().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    const err = el('p.err', { role: 'alert' });
    const name = el('input', { id: 'name', autocomplete: 'name', maxLength: 80, required: true });
    const contact = el('input', { id: 'contact', autocomplete: 'on', maxLength: 120, required: true, dir: 'auto' });
    const role = el('input', { id: 'role', maxLength: 120 });
    const btn = el('button.go', { type: 'submit', textContent: 'دخول' });
    const form = el('form.card.join', {
      noValidate: true,
      onsubmit: async (ev) => {
        ev.preventDefault();
        err.textContent = '';
        btn.disabled = true;
        try {
          const r = await api('join', { name: name.value, contact: contact.value, role: role.value });
          id = r.id;
          put('review.id', id);
          loadPending();
          await start();
          scrollTo(0, 0);
        } catch (e) {
          btn.disabled = false;
          err.textContent = { name: 'نرجو كتابة الاسم.', contact: 'نرجو كتابة رقم جوال أو بريد إلكتروني صحيح.', many: 'محاولات كثيرة، نرجو المحاولة بعد ساعة.', key: 'هذا الرابط غير صالح. نرجو طلب الرابط ممن أرسله.' }[e.message] || 'تعذّر الاتصال، نرجو المحاولة مرة أخرى.';
        }
      },
    },
    el('h2', { textContent: 'أهلًا بكم' }),
    el('p', { textContent: 'نرجو الاستماع إلى كل حديث مع متابعة النص، ثم بيان صحة القراءة أو موضع الخطأ فيها. القراءة بصوت آلي، ومراجعتكم هي التي يُعتمد عليها.' }),
    el('label', {}, 'الاسم', name),
    el('label', {}, 'رقم الجوال أو البريد الإلكتروني', contact),
    el('label', {}, 'الصفة العلمية (اختياري)', role),
    el('p.mut', { textContent: 'لا يرى اسمكم ووسيلة التواصل إلا المشرف، للمتابعة معكم فقط. ولإكمال العمل من جهاز آخر ادخلوا بالجوال أو البريد نفسه.' }),
    err, btn);
    const ready = books.length ? [el('h2', { textContent: 'الكتب المتاحة للمراجعة الآن' }), booksList(), later()] : [];
    main.replaceChildren(form, el('section.card.intro', {}, ...ready, el('h2', { textContent: 'طريقة المراجعة' }), steps()));
  }

  // ---- The sets ----
  const pills = (list, now, pick) => el('div.pills', { role: 'group' }, ...list.map(([k, t]) => el('button', { type: 'button', textContent: t, 'aria-pressed': String(k === now), onclick: () => pick(k) })));

  function setsView() {
    open = null;
    const parts = [progress(), pills([['todo', 'غير المراجعة'], ['first', 'ما يحتاج إلى تحقق أولًا'], ['all', 'الكل']], filter, (k) => { filter = k; setsView(); })];
    for (const b of books) {
      const all = b.sets.flatMap((s) => s.n);
      const n = all.filter((x) => isDone(b, x)).length;
      const mineFirst = (s) => (claims.get(s.id) && claims.get(s.id).own ? 0 : 1);
      const sets = b.sets.filter((s) => filter === 'all' || (left(b, s).length && (filter === 'todo' || s.q.some((x) => !isDone(b, x)))))
        .sort((x, y) => mineFirst(x) - mineFirst(y));
      const box = el('div', {}, ...sets.slice(0, 12).map((s) => row(b, s)));
      if (sets.length > 12) {
        const more = el('button', { type: 'button', textContent: `عرض بقية المجموعات (${sets.length - 12})`, onclick: () => { more.remove(); box.append(...sets.slice(12).map((s) => row(b, s))); } });
        box.append(more);
      }
      parts.push(el('section.card', {},
        el('div.head', {}, el('h2', { textContent: b.ar }), el('span.mut', { textContent: `روجع ${n.toLocaleString('en')} من ${all.length.toLocaleString('en')} (${share(n, all.length)})` })),
        el('div.meter', { 'aria-hidden': 'true' }, el('i', { style: `width:${(n / all.length) * 100}%` })),
        sets.length ? box : el('p.mut', { textContent: n === all.length ? '✓ اكتملت مراجعة هذا الكتاب، جزاكم الله خيرًا.' : 'لا شيء هنا في هذا العرض.' })));
    }
    const note = el('textarea', { id: 'note', rows: 3, maxLength: 5000, value: state.note || '' });
    const saved = el('span.saved', { role: 'status' });
    let t = 0;
    note.addEventListener('input', () => {
      state.note = note.value;
      saved.textContent = 'جارٍ الحفظ…';
      clearTimeout(t);
      t = setTimeout(() => api('note', { note: note.value }).then(() => { saved.textContent = '✓ حُفظ'; }, () => { saved.textContent = 'لم يُحفظ، تحققوا من الاتصال.'; }), 800);
    });
    parts.push(el('section.card', {}, el('label', {}, 'ملاحظات عامة', note), saved));
    parts.push(el('details.card.intro', {}, el('summary', { textContent: 'طريقة المراجعة' }), steps()));
    main.replaceChildren(...parts);
  }

  function row(b, s) {
    const c = claims.get(s.id), rest = left(b, s).length, reviewed = s.n.length - rest;
    const isMine = c && c.own, busy = c && !isMine && !c.stale;
    const q = s.q.filter((n) => !isDone(b, n)).length;
    const part = `(${reviewed} من ${s.n.length})`;
    const st = !rest ? ['done', '✓ اكتملت مراجعتها']
      : isMine ? ['mine', `معكم الآن ${part}`]
        : busy ? ['busy', `يراجعها الآن مراجع آخر ${part}`]
          : reviewed ? ['mut', `روجع بعضها ${part}`] : ['mut', 'لم يبدأها أحد'];
    let btn = null;
    if (isMine) btn = el('button.go', { type: 'button', textContent: rest ? 'متابعة' : 'فتح', onclick: () => setView(b, s) });
    else if (rest && !busy) btn = el('button', { type: 'button', textContent: 'ابدأ المراجعة', onclick: (e) => begin(b, s, e.target) });
    return el('div.row', {}, el('div', {},
      el('b', { textContent: `الأحاديث ${range(s)}` }), ' ', el('span.mut', { textContent: s.c.map(plain).join('، ') }),
      q ? el('div.chk', { textContent: `مواضع للتحقق: ${q}` }) : null,
      el(`div.st.${st[0]}`, { textContent: st[1] })), btn);
  }

  async function begin(b, s, btn) {
    btn.disabled = true;
    try { take(await api('claim', { set: s.id })); setView(b, s); } catch (e) {
      if (e.status === 409) { take(e.data); setsView(); say('بدأ مراجع آخر هذه المجموعة قبل لحظات، نرجو اختيار غيرها.'); setTimeout(() => say(''), 6000); } else { btn.disabled = false; say('تعذّر الاتصال، نرجو المحاولة مرة أخرى.'); }
    }
  }

  // ---- One set ----
  async function setView(b, s, showAll) {
    open = s;
    if (!texts[b.id]) {
      main.replaceChildren(el('p.mut', { textContent: 'جارٍ التحميل…' }));
      try { texts[b.id] = await (await fetch(`data/${b.id}.json`)).json(); } catch (e) { setsView(); say('تعذّر تحميل النص، نرجو المحاولة مرة أخرى.'); return; }
      if (open !== s) return;
    }
    const all = showAll || !left(b, s).length;
    const list = all ? s.n : left(b, s);         // what is answered now stays on screen until the next visit
    const next = el('button.go', { type: 'button', textContent: 'المجموعة التالية', onclick: () => {
      const free = b.sets.find((x) => x !== s && left(b, x).length && (!claims.get(x.id) || claims.get(x.id).stale || claims.get(x.id).own));
      if (free) begin(b, free, next); else { setsView(); scrollTo(0, 0); }
    } });
    main.replaceChildren(
      el('div.head', {}, el('h2', { textContent: `${b.ar}، ${range(s)}` }), el('button', { type: 'button', textContent: 'كل المجموعات', onclick: () => { setsView(); refresh(); scrollTo(0, 0); } })),
      el('p.mut', { textContent: 'النص مكتوب كما يُقرأ، بتسكين آخر الكلمة عند الوقف. تُحفظ إجاباتكم مباشرة.' }),
      pills([['todo', 'غير المراجعة'], ['all', 'الكل']], all ? 'all' : 'todo', (k) => setView(b, s, k === 'all')),
      el('div.cards', {}, ...list.map((n) => card(b, s, n))),
      el('div.act', {}, next, el('button', { type: 'button', textContent: 'ترك هذه المجموعة لغيري', onclick: async () => {
        try { take(await api('claim', { set: s.id, release: 1 })); setsView(); scrollTo(0, 0); } catch (e) { say('تعذّر الاتصال، نرجو المحاولة مرة أخرى.'); }
      } })));
    scrollTo(0, 0);
  }

  function card(b, s, n) {
    const h = texts[b.id][n], k = `${b.id}:${n}`;
    const a = mine.get(k) || { book: b.id, n, verdict: '', kinds: [], words: [], comment: '' };
    const other = (done.get(k) || {}).other;
    const words = h.t.split(' ').map((w, i) => el('span', { textContent: w, 'data-i': i }));
    const text = el('p.txt', { onclick: (e) => {
      const i = e.target.dataset.i;
      if (i === undefined) return;
      const at = a.words.findIndex((w) => w[0] === +i);
      if (at >= 0) a.words.splice(at, 1); else { a.words.push([+i, e.target.textContent]); a.words.sort((x, y) => x[0] - y[0]); a.verdict = 'no'; }
      change();
    } });
    words.forEach((w, i) => text.append(i ? ' ' : '', w));
    const ok = el('button.ok', { type: 'button', textContent: 'القراءة صحيحة', onclick: () => { a.verdict = a.verdict === 'ok' ? '' : 'ok'; if (a.verdict) { a.words = []; a.kinds = []; } change(); } });
    const no = el('button.no', { type: 'button', textContent: 'تحتاج إلى تصحيح', onclick: () => { a.verdict = a.verdict === 'no' ? '' : 'no'; if (!a.verdict) { a.words = []; a.kinds = []; } change(); } });
    const kinds = KINDS.map((t) => el('button', { type: 'button', textContent: t, onclick: () => { a.kinds = a.kinds.includes(t) ? a.kinds.filter((x) => x !== t) : [...a.kinds, t]; change(); } }));
    const more = el('div.more', {}, el('p', { textContent: 'المسوا الكلمة الخاطئة في النص أعلاه، ثم اختاروا نوع الخطأ:' }), el('div.pills', {}, ...kinds));
    const comment = el('textarea', { rows: 2, maxLength: 3000, value: a.comment, oninput: () => { a.comment = comment.value; save(); } });
    const audio = el('audio', { controls: true, preload: 'none', src: `${AUDIO}${b.v}/${String(n).padStart(3, '0')}.webm`, 'aria-label': `قراءة الحديث ${h.l}` });
    const bad = el('p.err', { hidden: true, textContent: 'تعذّر تشغيل التسجيل. تحققوا من الاتصال، وإن كان الجهاز قديمًا فنرجو تحديثه أو استعمال جهاز آخر.' });
    audio.addEventListener('error', () => { bad.hidden = false; });
    audio.addEventListener('playing', () => { bad.hidden = true; });
    const paint = () => {
      ok.setAttribute('aria-pressed', String(a.verdict === 'ok'));
      no.setAttribute('aria-pressed', String(a.verdict === 'no'));
      more.hidden = a.verdict !== 'no';
      kinds.forEach((x) => x.setAttribute('aria-pressed', String(a.kinds.includes(x.textContent))));
      words.forEach((w, i) => w.classList.toggle('bad', a.words.some((x) => x[0] === i)));
    };
    const save = () => {
      mine.set(k, a);
      count(k, a);
      queue({ ...a, set: s.id, folder: b.v });
    };
    const change = () => { paint(); save(); };
    paint();
    return el('article.card', {},
      el('div.head', {}, el('h3', { textContent: `الحديث ${h.l}` }), el('span.saved', { id: `s-${b.id}-${n}`, role: 'status', textContent: pending[k] ? 'جارٍ الحفظ…' : mine.has(k) ? '✓ حُفظ' : '' })),
      other ? el('p.st.done', { textContent: '✓ راجعه مراجع آخر' }) : null,
      text,
      el('div.play', {}, audio, el('button', { type: 'button', textContent: '5 ث للخلف', onclick: () => { audio.currentTime = Math.max(0, audio.currentTime - 5); } })), bad,
      h.p || h.c ? el('div.pt', {}, el('p.chk', { textContent: 'للتحقق:' }), ...(h.p || []).map((t) => el('p', { textContent: t })),
        ...(h.c || []).map(([x, y]) => el('p', {}, 'في المصدر ', el('b', { textContent: x }), ' وقُرئ ', el('b', { textContent: y })))) : null,
      el('div.act', {}, ok, no), more, el('label', {}, 'تعليق', comment));
  }

  document.addEventListener('play', (e) => { for (const x of document.querySelectorAll('audio')) if (x !== e.target) x.pause(); }, true);

  // ---- Start, and keep the list fresh ----
  async function refresh() {
    if (!state || !id) return;
    try { take(await api('state')); if (!open && document.activeElement.id !== 'note') { const y = scrollY; setsView(); scrollTo(0, y); } } catch (e) { /* next time */ }
  }
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  async function loadBooks() {
    const [index, audio] = await Promise.all([
      fetch('data/index.json').then((r) => r.json()), fetch('../../hadith/data/audio.json').then((r) => r.json())]);
    books = index.filter((b) => audio[b.id]).map((b) => {
      const has = new Set(audio[b.id].n);
      return { ...b, v: audio[b.id].v, total: b.sets.reduce((t, x) => t + x.n.length, 0), sets: b.sets.map((x) => ({ ...x, n: x.n.filter((n) => has.has(n)), q: x.q.filter((n) => has.has(n)) })).filter((x) => x.n.length) };
    });
  }
  async function start() {
    const [s] = await Promise.all([api('state'), loadBooks()]);
    take(s);
    whoEl();
    setsView();
    if (Object.keys(pending).length) send();
  }
  (async () => {
    if (!key) { main.replaceChildren(el('p.card', { textContent: 'نرجو فتح هذه الصفحة من الرابط الذي وصلكم كاملًا.' })); return; }
    if (!id) { joinView(); return; }
    loadPending();
    try { await start(); } catch (e) {
      if (e.status === 401) { id = null; put('review.id', null); joinView(); return; }
      main.replaceChildren(el('p.card', { textContent: e.status === 403 ? 'هذا الرابط غير صالح. نرجو طلب الرابط ممن أرسله.' : 'تعذّر الاتصال، نرجو إعادة فتح الصفحة.' }));
    }
  })();
})();
