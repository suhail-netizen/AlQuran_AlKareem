// Results of the scholars' review of the hadith readings: progress, corrections and comments, reviewers
// (with their contact), and an Excel-ready CSV. Link: /review/hadith/results/#k=<results key>. See worker/index.js.
(() => {
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const main = document.getElementById('main');
  const el = (tag, props = {}, ...kids) => {
    const [name, ...cls] = tag.split('.');
    const e = document.createElement(name);
    if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e) e[k] = v; else e.setAttribute(k, v);
    }
    e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return e;
  };
  const m = /[#&]k=([A-Za-z0-9]+)/.exec(location.hash);
  if (m) try { localStorage.setItem('review.resultsKey', m[1]); } catch (e) { /* private mode */ }
  const key = m ? m[1] : get('review.resultsKey');
  let data, books, audio;
  const texts = {};
  const pick = { verdict: 'no', book: '', who: '' };
  const VERDICT = { ok: 'صحيحة', no: 'تحتاج إلى تصحيح', '': 'تعليق فقط' };

  async function api(op, body) {
    const r = await fetch(`../api/${op}`, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'X-Key': key || '' }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status });
    return r.json();
  }
  const when = (t) => new Date(t).toLocaleString('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });
  const person = (id) => data.reviewers.find((r) => r.id === id) || { name: '؟' };
  const bookOf = (id) => books.find((b) => b.id === id) || { ar: id };
  const label = (a) => (texts[a.book] && texts[a.book][a.n] ? texts[a.book][a.n].l : String(a.n));
  const words = (a) => a.words.map((w) => w[1]).join('، ');

  function shown() {
    const order = (a) => books.findIndex((b) => b.id === a.book);
    return data.answers.filter((a) => (a.verdict || a.comment)
      && (!pick.verdict || (pick.verdict === 'no' ? a.verdict === 'no' || a.comment : a.verdict === 'ok'))
      && (!pick.book || a.book === pick.book) && (!pick.who || a.reviewer === pick.who))
      .sort((x, y) => order(x) - order(y) || x.n - y.n || x.at - y.at);
  }

  // Excel opens this with the Arabic intact (BOM). A leading = + - @ is quoted so it is never run as a formula.
  function csv() {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
    const head = ['الكتاب', 'رقم الحديث', 'النتيجة', 'الكلمات', 'نوع الخطأ', 'التعليق', 'المراجع', 'التواصل', 'التاريخ', 'النص كما يُقرأ', 'مجلد التسجيل', 'رقم الملف'];
    const lines = shown().map((a) => [bookOf(a.book).ar, label(a), VERDICT[a.verdict], words(a), a.kinds.join('، '), a.comment, person(a.reviewer).name, person(a.reviewer).contact,
      when(a.at), texts[a.book] && texts[a.book][a.n] ? texts[a.book][a.n].t : '', a.folder, a.n]);
    const url = URL.createObjectURL(new Blob(['\ufeff' + [head, ...lines].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    el('a', { href: url, download: `hadith-review-${new Date().toLocaleDateString('en-CA')}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  const select = (k, opts) => { const s = el('select', { onchange: () => { pick[k] = s.value; draw(); } }, ...opts.map(([v, t]) => el('option', { value: v, textContent: t, selected: pick[k] === v }))); return s; };
  // Two taps instead of a browser dialog for what cannot be undone
  const twice = (textIn, sure, run) => { const b = el('button', { type: 'button', textContent: textIn, onclick: async () => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = sure; setTimeout(() => { delete b.dataset.sure; b.textContent = textIn; }, 5000); return; }
    b.disabled = true;
    try { data = await run(); draw(); } catch (e) { b.disabled = false; b.textContent = 'تعذّر، حاول مرة أخرى'; }
  } }); return b; };

  function draw() {
    const done = new Set(data.answers.filter((a) => a.verdict).map((a) => `${a.book}:${a.n}`));
    const wrong = new Set(data.answers.filter((a) => a.verdict === 'no').map((a) => `${a.book}:${a.n}`));
    const list = shown();
    const items = (from) => list.slice(from, from + 100).map((a) => {
      const t = texts[a.book] && texts[a.book][a.n];
      const bad = new Set(a.words.map((w) => w[0]));
      const text = el('p.txt');
      if (t) t.t.split(' ').forEach((w, i) => text.append(i ? ' ' : '', bad.has(i) ? el('span.bad', { textContent: w }) : w));
      return el('div.item', {}, el('b', { textContent: `${bookOf(a.book).ar}، الحديث ${label(a)}` }),
        el('span.mut', { textContent: `${VERDICT[a.verdict]} · ${person(a.reviewer).name} · ${when(a.at)}` }),
        a.words.length ? el('span', {}, 'الكلمات: ', el('em', { textContent: words(a) })) : null,
        a.kinds.length ? el('span', { textContent: `نوع الخطأ: ${a.kinds.join('، ')}` }) : null,
        a.comment ? el('p.c', { textContent: a.comment }) : null,
        el('details', {}, el('summary', { textContent: 'النص والتسجيل' }), text, el('audio', { controls: true, preload: 'none', src: `https://audio.mutasami.sa/hadith/${a.folder}/${String(a.n).padStart(3, '0')}.webm` })));
    });
    const box = el('div', {}, ...items(0));
    const more = (from) => { if (from < list.length) { const b = el('button', { type: 'button', textContent: `عرض المزيد (${list.length - from})`, onclick: () => { b.remove(); box.append(...items(from)); more(from + 100); } }); box.append(b); } };
    more(100);
    main.replaceChildren(
      el('div.head', {}, el('p.mut', { textContent: 'هذه الصفحة لكم وحدكم، ففيها وسائل تواصل المراجعين. لا ترسلوا رابطها.' }),
        el('div.pills', {}, el('button', { type: 'button', textContent: 'تحديث', onclick: load }), el('button.go', { type: 'button', textContent: 'تنزيل لبرنامج إكسل', onclick: csv }))),
      el('section.card.nums', {}, ...[[done.size, 'الأحاديث المراجعة'], [wrong.size, 'ما يحتاج إلى تصحيح'], [data.reviewers.length, 'المراجعون']].map(([n, t]) => el('div', {}, el('b', { textContent: n }), t))),
      el('section.card', {}, el('h2', { textContent: 'التقدم' }), ...books.map((b) => {
        const have = audio[b.id].n, n = have.filter((x) => done.has(`${b.id}:${x}`)).length;
        return el('div', {}, el('div.head', {}, el('b', { textContent: b.ar }), el('span.mut', { textContent: `${n} من ${have.length}` })), el('div.meter', {}, el('i', { style: `width:${(n / have.length) * 100}%` })));
      })),
      el('section.card', {}, el('h2', { textContent: 'التصحيحات والتعليقات' }),
        el('div.filters', {}, select('verdict', [['no', 'التصحيحات والتعليقات'], ['ok', 'القراءات الصحيحة'], ['', 'الكل']]),
          select('book', [['', 'كل الكتب'], ...books.map((b) => [b.id, b.ar])]), select('who', [['', 'كل المراجعين'], ...data.reviewers.map((r) => [r.id, r.name])])),
        list.length ? box : el('p.mut', { textContent: 'لا شيء بعد.' })),
      el('section.card', {}, el('h2', { textContent: 'المراجعون' }), ...data.reviewers.map((r) => {
        const a = data.answers.filter((x) => x.reviewer === r.id && x.verdict);
        const held = data.claims.filter((c) => c.reviewer === r.id);
        return el('div.item', {}, el('b', { textContent: r.name }), r.role ? el('span', { textContent: r.role }) : null, el('bdi', { textContent: r.contact }),
          el('span.mut', { textContent: `راجع ${a.length}، منها ${a.filter((x) => x.verdict === 'no').length} تحتاج إلى تصحيح · آخر دخول ${when(r.seen)}` }),
          r.note ? el('p.c', { textContent: `ملاحظات عامة: ${r.note}` }) : null,
          el('div.pills', {}, ...held.map((c) => { const b = bookOf(c.sid.split('-')[0]); return twice(`إتاحة ${b.ar}، المجموعة ${c.sid.split('-')[1]} لغيره`, 'اضغط مرة أخرى للتأكيد', () => api('results/release', { set: c.sid })); }),
            twice('حذف المراجع وإجاباته', 'سيُحذف نهائيًا، اضغط مرة أخرى للتأكيد', () => api('results/remove', { id: r.id }))));
      }), data.reviewers.length ? null : el('p.mut', { textContent: 'لم يدخل أحد بعد.' })));
  }

  async function load() {
    try {
      const [d, index, au] = await Promise.all([api('results'), fetch('../data/index.json').then((r) => r.json()), fetch('../../../hadith/data/audio.json').then((r) => r.json())]);
      data = d; audio = au; books = index.filter((b) => au[b.id]);
      await Promise.all([...new Set(d.answers.map((a) => a.book))].filter((b) => !texts[b]).map(async (b) => { texts[b] = await (await fetch(`../data/${b}.json`)).json(); }));
      draw();
    } catch (e) {
      main.replaceChildren(el('p.card', { textContent: e.status === 403 ? 'نرجو فتح هذه الصفحة من رابطها الخاص كاملًا.' : 'تعذّر الاتصال، نرجو إعادة فتح الصفحة.' }));
    }
  }
  load();
})();
