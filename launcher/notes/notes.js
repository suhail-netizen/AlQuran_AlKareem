// ------------------------------------------------------------------
// Notebook («الدفتر»): notes for students of knowledge, kept on this tablet only.
//
//   - Rich text: headings, bold/italic/underline, lists, quotes, tables, dividers.
//   - Ayat: type @ and a reference (@2:255, @2:255-257, @البقرة 255, @baqarah 255), or use the Ayah
//     button (by surah and number, or by searching the text). The ayah goes in as a card that cannot be
//     edited, in the Mushaf's Uthmani text (../quran/data/quran_text.js, the reader's own text).
//     Each card has Tafsir (the reader's five works, ../quran/tafsir/) and an optional translation.
//   - Hadith: the Hadith button (or /hadith) searches the Hadith app's books (../hadith/data/).
//   - Honorifics: ﷺ and the other phrases from the ﷺ button, or /salla, /radi...
//   - / at the start of a word opens the command list.
//   - Search across all notes in the side list.
//
// Storage: one localStorage key per note, 'notes.n.<id>' = {id, title, html, text, created, updated}.
// Saved as you type. Only the user's "Delete my data" (My account) or deleting a note removes it.
// ------------------------------------------------------------------
(function () {
  const $ = (id) => document.getElementById(id);
  const get = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lang = get('app.lang') === 'en' ? 'en' : 'ar';
  const KIOSK = get('app.kiosk') === '1';
  const IDX = window.QURAN_INDEX;
  const SURAHS = IDX.surahs;
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const T = {
    ar: {
      title: 'الدفتر', home: 'الرئيسية', newNote: 'ملاحظة جديدة', findPh: 'ابحث في ملاحظاتك', titlePh: 'العنوان',
      untitled: 'ملاحظة بلا عنوان', noNotes: 'لا توجد ملاحظات بعد. اضغط «ملاحظة جديدة» للبدء.', noFound: 'لا توجد ملاحظات فيها هذه الكلمات.',
      count: (n) => (n === 0 ? 'لا توجد ملاحظات' : n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتان' : n <= 10 ? `${n} ملاحظات` : `${n} ملاحظة`),
      saved: 'محفوظ على هذا الجهاز', saving: 'جارٍ الحفظ…', full: 'لم يُحفظ: مساحة الجهاز ممتلئة', edited: (d) => `آخر تعديل ${d}`,
      hint: 'اكتب @ ثم رقم السورة والآية مثل @2:255 لإدراج آية، أو / لقائمة الأوامر.',
      back: 'الملاحظات', undo: 'تراجع', redo: 'إعادة', h2: 'عنوان', h3: 'عنوان فرعي', bold: 'عريض', italic: 'مائل', underline: 'تسطير',
      ul: 'قائمة نقطية', ol: 'قائمة مرقمة', quote: 'اقتباس', table: 'جدول', hr: 'فاصل', mark: 'تظليل',
      ayah: 'آية', hadith: 'حديث', honor: 'ﷺ', print: 'طباعة', copy: 'نسخ النص', del: 'حذف الملاحظة', copied: 'نُسخ النص',
      rowAdd: 'صف', colAdd: 'عمود', rowDel: 'حذف صف', colDel: 'حذف عمود', tableDel: 'حذف الجدول',
      insAyah: 'إدراج آية', byRef: 'بالسورة والرقم', bySearch: 'بالبحث في النص', surah: 'السورة', fromAyah: 'من الآية', toAyah: 'إلى الآية',
      withTrans: 'مع الترجمة الإنجليزية (صحيح إنترناشيونال)', insert: 'إدراج', ayahFindPh: 'اكتب كلمات من الآية',
      tooMany: (n) => `يمكن إدراج ${n} آية في المرة الواحدة على الأكثر.`, results: (n) => `${n} نتيجة`, more: (n) => `أول ${n} نتيجة. زد كلمة لتضييق البحث.`,
      insHadith: 'إدراج حديث', hadithFindPh: 'اكتب كلمات من الحديث أو رقمه', all: 'الكل', loading: 'جارٍ التحميل…', offline: 'تعذّر التحميل. تحقّق من الاتصال.',
      num: (n) => `الحديث ${n}`,
      tafsir: 'التفسير', trans: 'الترجمة', remove: 'حذف', insTafsir: 'إدراج تحت الآية', tafsirOf: (r) => `تفسير ${r}`,
      honors: ['ﷺ', 'صلى الله عليه وسلم', 'رضي الله عنه', 'رضي الله عنها', 'رضي الله عنهما', 'رضي الله عنهم', 'رحمه الله', 'رحمهم الله', 'عليه السلام', 'عليهم السلام', 'عز وجل', 'سبحانه وتعالى', 'جل جلاله', 'تبارك وتعالى'],
      delTitle: 'حذف هذه الملاحظة؟', delWhy: 'تُحذف الملاحظة من هذا الجهاز ولا يمكن استرجاعها.', delYes: 'نعم، احذف', cancel: 'إلغاء',
      cmds: { ayah: 'آية', hadith: 'حديث', h2: 'عنوان', h3: 'عنوان فرعي', ul: 'قائمة نقطية', ol: 'قائمة مرقمة', quote: 'اقتباس', table: 'جدول', hr: 'فاصل', salla: 'ﷺ صلى الله عليه وسلم', radi: 'رضي الله عنه', rahimahu: 'رحمه الله', alayhi: 'عليه السلام', azza: 'عز وجل' },
      surahRef: (s, a, b) => `${s.name}: ${b && b !== a ? `${a}-${b}` : a}`, wholeSurah: 'اكتب رقم الآية بعد النقطتين',
    },
    en: {
      title: 'Notebook', home: 'Home', newNote: 'New note', findPh: 'Search your notes', titlePh: 'Title',
      untitled: 'Untitled note', noNotes: 'No notes yet. Tap “New note” to start.', noFound: 'No notes contain these words.',
      count: (n) => (n === 0 ? 'No notes' : n === 1 ? '1 note' : `${n} notes`),
      saved: 'Saved on this tablet', saving: 'Saving…', full: 'Not saved: the tablet’s storage is full', edited: (d) => `Edited ${d}`,
      hint: 'Type @ and a reference like @2:255 to insert an ayah, or / for commands.',
      back: 'Notes', undo: 'Undo', redo: 'Redo', h2: 'Heading', h3: 'Subheading', bold: 'Bold', italic: 'Italic', underline: 'Underline',
      ul: 'Bulleted list', ol: 'Numbered list', quote: 'Quote', table: 'Table', hr: 'Divider', mark: 'Highlight',
      ayah: 'Ayah', hadith: 'Hadith', honor: 'ﷺ', print: 'Print', copy: 'Copy text', del: 'Delete note', copied: 'Text copied',
      rowAdd: 'Row', colAdd: 'Column', rowDel: 'Delete row', colDel: 'Delete column', tableDel: 'Delete table',
      insAyah: 'Insert an ayah', byRef: 'By surah and number', bySearch: 'By searching the text', surah: 'Surah', fromAyah: 'From ayah', toAyah: 'To ayah',
      withTrans: 'With the English translation (Saheeh International)', insert: 'Insert', ayahFindPh: 'Type words from the ayah (Arabic)',
      tooMany: (n) => `You can insert up to ${n} ayat at a time.`, results: (n) => `${n} results`, more: (n) => `First ${n} results. Add a word to narrow the search.`,
      insHadith: 'Insert a hadith', hadithFindPh: 'Type words from the hadith (Arabic) or its number', all: 'All', loading: 'Loading…', offline: 'Could not load. Check the connection.',
      num: (n) => `Hadith ${n}`,
      tafsir: 'Tafsir', trans: 'Translation', remove: 'Remove', insTafsir: 'Insert under the ayah', tafsirOf: (r) => `Tafsir of ${r}`,
      honors: ['ﷺ', 'صلى الله عليه وسلم', 'رضي الله عنه', 'رضي الله عنها', 'رضي الله عنهما', 'رضي الله عنهم', 'رحمه الله', 'رحمهم الله', 'عليه السلام', 'عليهم السلام', 'عز وجل', 'سبحانه وتعالى', 'جل جلاله', 'تبارك وتعالى', '(peace be upon him)', '(may Allah be pleased with him)', '(may Allah have mercy on him)'],
      delTitle: 'Delete this note?', delWhy: 'The note is removed from this tablet and cannot be brought back.', delYes: 'Yes, delete', cancel: 'Cancel',
      cmds: { ayah: 'Ayah', hadith: 'Hadith', h2: 'Heading', h3: 'Subheading', ul: 'Bulleted list', ol: 'Numbered list', quote: 'Quote', table: 'Table', hr: 'Divider', salla: 'ﷺ', radi: 'رضي الله عنه', rahimahu: 'رحمه الله', alayhi: 'عليه السلام', azza: 'عز وجل' },
      surahRef: (s, a, b) => `${s.tr} ${b && b !== a ? `${a}-${b}` : a}`, wholeSurah: 'Type the ayah number after the colon',
    },
  }[lang];
  // Words that find each / command (Arabic and English, whatever the language).
  const CMD_WORDS = {
    ayah: 'ayah aya verse quran اية آية قران', hadith: 'hadith حديث', h2: 'heading h1 h2 title عنوان', h3: 'subheading h3 فرعي',
    ul: 'list bullet قائمة نقاط', ol: 'numbered list ordered مرقمة ترقيم', quote: 'quote اقتباس', table: 'table جدول', hr: 'divider line hr فاصل خط',
    salla: 'salla saw pbuh صلى صلي', radi: 'radi ra رضي', rahimahu: 'rahimahu rh رحمه', alayhi: 'alayhi as عليه السلام', azza: 'azza swt عز جل',
  };
  const MAX_AYAT = 40;

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = T[el.dataset.t]; });
  document.querySelectorAll('[data-ph]').forEach((el) => { el.placeholder = T[el.dataset.ph]; });
  if (KIOSK) document.body.classList.add('kiosk');

  // ---------------- Arabic text helpers ----------------
  // For search: drop diacritics, Quranic marks and tatweel; one form of alef, ya and ta marbuta.
  const norm = (s) => String(s)
    .replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d))
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .toLowerCase();
  const plain = (s) => norm(s).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const fmtDate = (t) => new Date(t).toLocaleString(lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  // ---------------- Loading the Quran, hadith and tafsir data ----------------
  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) {
      loaded[src] = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error(src)); };
        document.head.appendChild(s);
      });
    }
    return loaded[src];
  }
  const quranText = () => loadScript('../quran/data/quran_text.js').then(() => window.QURAN_TEXT);
  // JSON from the network, or from any of the site's caches (the reader saves tafsir pages for offline use).
  async function getJSON(url) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
    } catch (e) { /* offline: try the caches */ }
    if (window.caches) {
      const hit = await caches.match(new URL(url, location.href).href, { ignoreSearch: true });
      if (hit) return hit.json();
    }
    throw new Error(url);
  }
  // Simple (Tanzil) text of each ayah for searching, with its surah and number.
  let searchRows = null;
  async function ayahSearchRows() {
    if (searchRows) return searchRows;
    await loadScript('../quran/data/search_data.js');
    const lines = window.QURAN_SEARCH.simple.split('\n');
    searchRows = [];
    let i = 0;
    for (const s of SURAHS) for (let a = 1; a <= s.verses; a++) searchRows.push({ s: s.id, a, n: ` ${plain(lines[i++] || '')} ` });
    return searchRows;
  }
  // Index of a surah, ayah in QURAN_TEXT and the Mushaf page it is on (for the tafsir files).
  const ayahText = (Q, s, a) => (Q[s - 1] || [])[a - 1];
  function pageOf(s, a) {
    const k = s * 1000 + a;
    const i = IDX.pages.findIndex((p) => k >= p.first[0] * 1000 + p.first[1] && k <= p.last[0] * 1000 + p.last[1]);
    return i + 1;
  }

  // ---------------- Notes storage ----------------
  const KEY = 'notes.n.';
  function allNotes() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(KEY)) { try { out.push(JSON.parse(localStorage.getItem(k))); } catch (e) { /* skip */ } }
      }
    } catch (e) { /* ignore */ }
    return out.sort((x, y) => y.updated - x.updated);
  }
  const loadNote = (id) => { try { return JSON.parse(get(KEY + id)); } catch (e) { return null; } };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  let cur = null;          // the open note
  let saveTimer = null;
  const editor = $('editor'), titleEl = $('note-title');

  function noteText() {
    // Plain text for search and the list preview (cards included).
    return editor.innerText.replace(/\s+/g, ' ').trim();
  }
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    if (!cur) return;
    const html = editor.innerHTML, title = titleEl.value.trim();
    if (html === cur.html && title === cur.title) { showSaved(); return; }
    cur.html = html; cur.title = title; cur.text = noteText(); cur.updated = Date.now();
    const ok = put(KEY + cur.id, JSON.stringify(cur));
    $('hint').textContent = ok ? T.saved : T.full;
    $('hint').classList.toggle('bad', !ok);
    $('meta').textContent = T.edited(fmtDate(cur.updated));
    renderList();
  }
  function showSaved() { $('hint').textContent = T.saved; $('hint').classList.remove('bad'); }
  function saveSoon() {
    $('hint').textContent = T.saving;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 600);
  }
  // A note that was opened and left empty is not kept.
  function dropIfEmpty() {
    if (cur && !titleEl.value.trim() && !noteText() && !editor.querySelector('figure, table, hr')) {
      try { localStorage.removeItem(KEY + cur.id); } catch (e) { /* ignore */ }
      cur = null;
    }
  }

  // Phones and upright tablets show the list and the open note one at a time: Back on the note returns to the list.
  let noteLayer = null;
  function openNote(n) {
    saveNow(); dropIfEmpty();
    cur = n;
    titleEl.value = n.title || '';
    editor.innerHTML = n.html || '<p><br></p>';
    $('meta').textContent = n.updated ? T.edited(fmtDate(n.updated)) : '';
    $('hint').textContent = n.html ? T.saved : T.hint;
    $('app').classList.remove('show-list');
    if (!noteLayer && !matchMedia('(min-width: 900px)').matches) noteLayer = Nav.layer(backToList);
    put('notes.last', n.id);
    renderList();
    $('sheet-scroll').scrollTop = 0;
  }
  function newNote() {
    const now = Date.now();
    const n = { id: newId(), title: '', html: '', text: '', created: now, updated: now };
    openNote(n);
    put(KEY + n.id, JSON.stringify(n));
    renderList();
    titleEl.focus();
  }

  // ---------------- Notes list and search ----------------
  function renderList() {
    const notes = allNotes();
    $('count').textContent = T.count(notes.length);
    const q = plain($('find').value);
    const words = q ? q.split(' ') : [];
    const shown = words.length
      ? notes.filter((n) => { const h = plain(`${n.title} ${n.text}`); return words.every((w) => h.includes(w)); })
      : notes;
    const list = $('list');
    list.replaceChildren();
    for (const n of shown) {
      const li = document.createElement('li');
      li.className = 'item' + (cur && cur.id === n.id ? ' on' : '');
      li.tabIndex = 0;
      const snippet = (n.text || '').slice(0, 140);
      li.innerHTML = `<div class="item-title" dir="auto">${esc(n.title || T.untitled)}</div><div class="item-text" dir="auto">${esc(snippet)}</div><div class="item-date">${esc(fmtDate(n.updated))}</div>`;
      li.addEventListener('click', () => { const fresh = loadNote(n.id); if (fresh) openNote(fresh); });
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') li.click(); });
      list.appendChild(li);
    }
    $('empty').hidden = shown.length > 0;
    $('empty').textContent = notes.length ? T.noFound : T.noNotes;
  }
  $('find').addEventListener('input', renderList);
  $('new-btn').addEventListener('click', newNote);

  // ---------------- Toolbar ----------------
  const ICON = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    undo: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10h3"/>',
    h2: '<path d="M4 5v14M14 5v14M4 12h10M18 19v-8l-2 1.5"/>',
    h3: '<path d="M5 6v12M12 6v12M5 12h7M16 11h4l-2.5 3a2.5 2.5 0 1 1-2 3.6"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" stroke-width="2.4"/>',
    italic: '<path d="M10 5h8M6 19h8M14 5l-4 14"/>',
    underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
    mark: '<path d="M4 20h7M14 4l6 6-8 8H6v-6z"/>',
    ul: '<circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M10 7h10M10 12h10M10 17h10"/>',
    ol: '<path d="M4 5h2v5M4 10h4M4 14h3l-3 4h4M11 7h9M11 12h9M11 17h9"/>',
    quote: '<path d="M6 17c-2 0-2-3-2-5 0-3 2-5 5-6M14 17c-2 0-2-3-2-5 0-3 2-5 5-6M4 12h4v5H4zM12 12h4v5h-4z"/>',
    table: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 15h18M9 5v14M15 5v14"/>',
    hr: '<path d="M3 12h18M6 7h12M6 17h12" opacity=".9"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  };
  const svgIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const TOOLS = [
    ['back', 'narrow'], ['ayah', 'word'], ['hadith', 'word'], ['honor', 'word'], '|', ['undo'], ['redo'], '|', ['h2'], ['h3'], ['bold'], ['italic'], ['underline'], ['mark'], '|',
    ['ul'], ['ol'], ['quote'], ['table'], ['hr'], '|', ['copy'], ['print'], ['del'],
  ];
  function buildTools() {
    const bar = $('tools');
    for (const t of TOOLS) {
      if (t === '|') { const s = document.createElement('span'); s.className = 'sep'; bar.appendChild(s); continue; }
      const [k, kind] = t;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tool' + (kind ? ` ${kind}` : ''); b.dataset.cmd = k;
      b.title = T[k]; b.setAttribute('aria-label', T[k]);
      b.innerHTML = kind === 'word' ? `<span>${esc(T[k])}</span>` : kind === 'narrow' ? `${svgIcon('back')}<span>${esc(T.back)}</span>` : svgIcon(k);
      // Keep the caret in the note while tapping the toolbar.
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => runCmd(k, b));
      bar.appendChild(b);
    }
    const tt = $('table-tools');
    for (const k of ['rowAdd', 'colAdd', 'rowDel', 'colDel', 'tableDel']) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tool word small'; b.textContent = (k.endsWith('Add') ? '+ ' : '') + T[k];
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => tableCmd(k));
      tt.appendChild(b);
    }
  }

  // The caret position in the note, kept while a dialog or menu is open.
  let savedRange = null;
  function keepRange() {
    const sel = getSelection();
    if (sel.rangeCount && editor.contains(sel.getRangeAt(0).startContainer)) savedRange = sel.getRangeAt(0).cloneRange();
  }
  function restoreRange() {
    editor.focus({ preventScroll: true });
    const sel = getSelection();
    if (savedRange && editor.contains(savedRange.startContainer)) { sel.removeAllRanges(); sel.addRange(savedRange); return; }
    if (!sel.rangeCount || !editor.contains(sel.getRangeAt(0).startContainer)) {
      const r = document.createRange(); r.selectNodeContents(editor); r.collapse(false); sel.removeAllRanges(); sel.addRange(r);
    }
  }
  document.addEventListener('selectionchange', () => { keepRange(); updateTableTools(); });

  const exec = (c, v = null) => { restoreRange(); document.execCommand(c, false, v); saveSoon(); };
  function currentBlock() {
    const sel = getSelection();
    if (!sel.rangeCount) return null;
    let n = sel.getRangeAt(0).startContainer;
    while (n && n !== editor) { if (n.nodeType === 1 && /^(P|H2|H3|BLOCKQUOTE|LI|DIV|TD|TH)$/.test(n.tagName)) return n; n = n.parentNode; }
    return null;
  }
  function toggleBlock(tag) {
    restoreRange();
    const b = currentBlock();
    const inside = b && b.closest && b.closest(tag);
    document.execCommand('formatBlock', false, inside ? 'p' : tag);
    saveSoon();
  }

  function backToList() {
    if (noteLayer) { noteLayer.done(); noteLayer = null; }
    saveNow(); dropIfEmpty(); $('app').classList.add('show-list'); renderList();
  }

  function runCmd(k, btn) {
    switch (k) {
      case 'back': backToList(); break;
      case 'undo': case 'redo': exec(k); break;
      case 'bold': case 'italic': case 'underline': exec(k); break;
      case 'mark': {
        restoreRange();
        const on = document.queryCommandValue('hiliteColor') && !/transparent|rgba\(0, 0, 0, 0\)/.test(document.queryCommandValue('hiliteColor'));
        document.execCommand('styleWithCSS', false, true);
        document.execCommand('hiliteColor', false, on ? 'transparent' : 'rgba(212, 174, 98, 0.45)');
        document.execCommand('styleWithCSS', false, false);
        saveSoon(); break;
      }
      case 'h2': toggleBlock('h2'); break;
      case 'h3': toggleBlock('h3'); break;
      case 'quote': toggleBlock('blockquote'); break;
      case 'ul': exec('insertUnorderedList'); break;
      case 'ol': exec('insertOrderedList'); break;
      case 'hr': restoreRange(); insertBlockHTML('<hr>'); break;
      case 'table': restoreRange(); insertTable(); break;
      case 'ayah': openAyahDialog(); break;
      case 'hadith': openHadithDialog(); break;
      case 'honor': openHonorMenu(btn); break;
      case 'copy': copyText(); break;
      case 'print': saveNow(); window.print(); break;
      case 'del': $('del-dlg').showModal(); break;
      default: break;
    }
  }

  // Insert block content (a card, a table, a divider) after the current block, with an empty line after it.
  function insertBlockHTML(html, focusInside) {
    restoreRange();
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    const nodes = [...wrap.childNodes];
    let b = currentBlock();
    while (b && b.parentNode !== editor) b = b.parentNode;     // top-level block under the caret
    const after = document.createElement('p'); after.innerHTML = '<br>';
    const frag = document.createDocumentFragment();
    nodes.forEach((n) => frag.appendChild(n));
    frag.appendChild(after);
    if (b && b.parentNode === editor) {
      const empty = !b.textContent.trim() && !b.querySelector('figure, table, hr, img');
      if (empty && /^(P|DIV|H2|H3)$/.test(b.tagName)) editor.replaceChild(frag, b);
      else editor.insertBefore(frag, b.nextSibling);
    } else editor.appendChild(frag);
    const target = focusInside ? nodes[0].querySelector(focusInside) : after;
    const r = document.createRange(); r.selectNodeContents(target); r.collapse(true);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    savedRange = r.cloneRange();
    (target.nodeType === 1 ? target : nodes[0]).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    saveSoon();
    return nodes;
  }

  // ---------------- Tables ----------------
  function insertTable() {
    const row = (cell) => `<tr>${cell.repeat(3)}</tr>`;
    insertBlockHTML(`<table class="tbl"><tbody>${row('<th><br></th>')}${row('<td><br></td>').repeat(2)}</tbody></table>`, 'th');
  }
  function cellAtCaret() {
    const sel = getSelection();
    if (!sel.rangeCount) return null;
    const n = sel.getRangeAt(0).startContainer;
    const el = n.nodeType === 1 ? n : n.parentElement;
    const c = el && el.closest('td, th');
    return c && editor.contains(c) ? c : null;
  }
  function updateTableTools() { $('table-tools').hidden = !cellAtCaret(); }
  function tableCmd(k) {
    restoreRange();
    const c = cellAtCaret(); if (!c) return;
    const tr = c.parentElement, table = c.closest('table'), col = c.cellIndex;
    if (k === 'rowAdd') {
      const nr = document.createElement('tr');
      for (let i = 0; i < tr.cells.length; i++) { const td = document.createElement('td'); td.innerHTML = '<br>'; nr.appendChild(td); }
      tr.after(nr);
    } else if (k === 'colAdd') {
      for (const r of table.rows) { const cell = document.createElement(r.cells[0] && r.cells[0].tagName === 'TH' ? 'th' : 'td'); cell.innerHTML = '<br>'; r.cells[col] ? r.cells[col].after(cell) : r.appendChild(cell); }
    } else if (k === 'rowDel') {
      if (table.rows.length > 1) tr.remove(); else table.remove();
    } else if (k === 'colDel') {
      if (tr.cells.length > 1) { for (const r of table.rows) if (r.cells[col]) r.cells[col].remove(); } else table.remove();
    } else if (k === 'tableDel') table.remove();
    updateTableTools();
    saveSoon();
  }

  // ---------------- Ayah cards ----------------
  const surahOf = (s) => SURAHS[s - 1];
  function refLabel(s, a, b) { return T.surahRef(surahOf(s), a, b); }
  // The card keeps its reference in data-* and shows the Mushaf text, which cannot be edited.
  function ayahCardHTML(Q, s, a, b, tr) {
    const parts = [];
    for (let i = a; i <= b; i++) parts.push(`${esc(ayahText(Q, s, i))} ﴿${arNum(i)}﴾`);
    const sr = surahOf(s);
    const nums = `<bdi dir="ltr">${b !== a ? `${a}-${b}` : a}</bdi>`;
    return `<figure class="q-card" contenteditable="false" data-s="${s}" data-a="${a}" data-b="${b}">`
      + `<div class="q-text q-font" dir="rtl" lang="ar">${parts.join(' ')}</div>`
      + (tr ? `<div class="q-tr" dir="ltr" lang="en">${esc(tr)}</div>` : '')
      + `<figcaption class="card-foot"><span class="ref" dir="rtl">﴿${esc(sr.name)}: ${nums}﴾</span>${lang === 'en' ? `<span class="ref-en" dir="ltr">${esc(sr.tr)} ${s}:${b !== a ? `${a}-${b}` : a}</span>` : ''}`
      + `<span class="card-btns">${cardBtn('tafsir')}${cardBtn('trans')}${cardBtn('remove')}</span></figcaption></figure>`;
  }
  const cardBtn = (k) => `<button type="button" class="card-btn" data-act="${k}">${esc(T[k])}</button>`;

  async function translationOf(s, a, b) {
    const cat = await catalog();
    const w = cat.find((x) => x.id === 'en-sahih');
    if (!w) return '';
    const texts = await tafsirTexts(w, s, a, b);
    return texts.map(([, ai, t]) => (b !== a ? `(${ai}) ${t}` : t)).join(' ');
  }
  async function insertAyah(s, a, b, withTr) {
    b = Math.max(a, Math.min(b || a, surahOf(s).verses));
    if (b - a + 1 > MAX_AYAT) { toast(T.tooMany(MAX_AYAT)); return false; }
    const Q = await quranText();
    let tr = '';
    if (withTr) { try { tr = await translationOf(s, a, b); } catch (e) { toast(T.offline); } }
    insertBlockHTML(ayahCardHTML(Q, s, a, b, tr));
    return true;
  }

  // Buttons on the cards.
  editor.addEventListener('click', async (e) => {
    const btn = e.target.closest('.card-btn');
    if (!btn) return;
    e.preventDefault();
    const card = btn.closest('figure');
    const act = btn.dataset.act;
    if (act === 'remove') { card.remove(); saveSoon(); return; }
    if (act === 'trans') {
      const old = card.querySelector('.q-tr');
      if (old) { old.remove(); saveSoon(); return; }
      try {
        const t = await translationOf(+card.dataset.s, +card.dataset.a, +card.dataset.b);
        const d = document.createElement('div'); d.className = 'q-tr'; d.dir = 'ltr'; d.lang = 'en'; d.textContent = t;
        card.querySelector('.q-text').after(d); saveSoon();
      } catch (err) { toast(T.offline); }
      return;
    }
    if (act === 'tafsir') openTafsir(card);
  });

  // ---------------- Tafsir ----------------
  let catalogP = null;
  const catalog = () => (catalogP = catalogP || getJSON('../quran/tafsir/catalog.json').catch((e) => { catalogP = null; throw e; }));
  async function tafsirTexts(w, s, a, b) {
    const pages = new Set();
    for (let i = a; i <= b; i++) pages.add(pageOf(s, i));
    const out = [];
    for (const p of pages) {
      const d = await getJSON(`../quran/${w.pages}/${String(p).padStart(3, '0')}.json`);
      for (const row of d.t) if (row[0] === s && row[1] >= a && row[1] <= b) out.push(row);
    }
    return out.sort((x, y) => x[1] - y[1]);
  }
  let tafsirCard = null, tafsirWork = get('notes.tafsir', 'ar-muyassar'), tafsirShown = [];
  async function openTafsir(card) {
    tafsirCard = card;
    const s = +card.dataset.s, a = +card.dataset.a, b = +card.dataset.b;
    $('t-head').textContent = T.tafsirOf(refLabel(s, a, b));
    $('t-body').textContent = T.loading;
    $('tafsir-dlg').showModal();
    let cat;
    try { cat = await catalog(); } catch (e) { $('t-body').textContent = T.offline; return; }
    const works = cat.filter((w) => w.pages);
    if (!works.some((w) => w.id === tafsirWork)) tafsirWork = works[0].id;
    const chips = $('t-works'); chips.replaceChildren();
    for (const w of works) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'chip'; c.textContent = (w.short || w.name)[lang];
      c.setAttribute('aria-pressed', String(w.id === tafsirWork));
      c.addEventListener('click', () => { tafsirWork = w.id; put('notes.tafsir', w.id); openTafsir(card); });
      chips.appendChild(c);
    }
    const w = works.find((x) => x.id === tafsirWork);
    try {
      tafsirShown = await tafsirTexts(w, s, a, b);
      const body = $('t-body'); body.replaceChildren();
      body.dir = w.lang === 'ar' ? 'rtl' : 'ltr';
      for (const [, ai, t] of tafsirShown) {
        const p = document.createElement('p');
        p.innerHTML = `${b !== a ? `<b>(${ai})</b> ` : ''}${esc(t)}`;
        body.appendChild(p);
      }
      $('t-insert').dataset.work = w.id;
      $('t-insert').dataset.name = (w.short || w.name)[lang];
    } catch (e) { $('t-body').textContent = T.offline; tafsirShown = []; }
  }
  $('t-insert').addEventListener('click', async () => {
    if (!tafsirCard || !tafsirShown.length) return;
    const cat = await catalog();
    const w = cat.find((x) => x.id === $('t-insert').dataset.work);
    const multi = tafsirShown.length > 1;
    const dir = w.lang === 'ar' ? 'rtl' : 'ltr';
    const q = document.createElement('blockquote');
    q.className = 'tafsir-q'; q.dir = dir;
    q.innerHTML = `<strong>${esc(w.name[w.lang] || w.name[lang])}:</strong> ` + tafsirShown.map(([, ai, t]) => `${multi ? `(${ai}) ` : ''}${esc(t)}`).join(' ');
    tafsirCard.after(q);
    if (!q.nextElementSibling) { const p = document.createElement('p'); p.innerHTML = '<br>'; q.after(p); }
    $('tafsir-dlg').close();
    saveSoon();
  });

  // ---------------- Insert-ayah dialog ----------------
  function fillSurahSelect() {
    const sel = $('a-surah');
    for (const s of SURAHS) {
      const o = document.createElement('option');
      o.value = s.id; o.textContent = `${s.id}. ${lang === 'ar' ? s.name : `${s.tr} (${s.name})`}`;
      sel.appendChild(o);
    }
  }
  async function refPreview() {
    const s = +$('a-surah').value, max = surahOf(s).verses;
    const from = $('a-from'), to = $('a-to');
    from.max = max; to.max = max;
    let a = Math.min(Math.max(1, +from.value || 1), max);
    let b = Math.min(Math.max(a, +to.value || a), max);
    const Q = await quranText();
    const pv = $('a-preview');
    if (b - a + 1 > MAX_AYAT) { pv.textContent = T.tooMany(MAX_AYAT); return; }
    const parts = [];
    for (let i = a; i <= b; i++) parts.push(`${ayahText(Q, s, i)} ﴿${arNum(i)}﴾`);
    pv.textContent = parts.join(' ');
  }
  function openAyahDialog(s, a) {
    keepRange();
    if (s) { $('a-surah').value = s; $('a-from').value = a || 1; $('a-to').value = a || 1; }
    else if (!$('a-from').value) { $('a-from').value = 1; $('a-to').value = 1; }
    $('a-trans').checked = get('notes.withTrans') === '1';
    refPreview();
    $('ayah-dlg').showModal();
  }
  $('a-surah').addEventListener('change', () => { $('a-from').value = 1; $('a-to').value = 1; refPreview(); });
  $('a-from').addEventListener('input', () => { if (+$('a-to').value < +$('a-from').value) $('a-to').value = $('a-from').value; refPreview(); });
  $('a-to').addEventListener('input', refPreview);
  $('a-trans').addEventListener('change', () => put('notes.withTrans', $('a-trans').checked ? '1' : '0'));
  $('a-insert').addEventListener('click', async () => {
    const s = +$('a-surah').value, a = Math.max(1, +$('a-from').value || 1), b = Math.max(a, +$('a-to').value || a);
    if (await insertAyah(s, a, b, $('a-trans').checked)) $('ayah-dlg').close();
  });
  $('ayah-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    $('ayah-tabs').querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll('#ayah-dlg [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
    if (b.dataset.tab === 'search') { $('a-find').focus(); ayahSearchRows(); }
  });
  let findTimer = null;
  $('a-find').addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(ayahSearch, 250); });
  async function ayahSearch() {
    const q = plain($('a-find').value);
    const out = $('a-results'); out.replaceChildren();
    if (q.length < 2) return;
    const rows = await ayahSearchRows(), Q = await quranText();
    const words = q.split(' ');
    const hits = [];
    for (const r of rows) { if (words.every((w) => r.n.includes(w))) { hits.push(r); if (hits.length >= 60) break; } }
    const head = document.createElement('li'); head.className = 'res-head';
    head.textContent = hits.length >= 60 ? T.more(60) : T.results(hits.length);
    out.appendChild(head);
    for (const h of hits) {
      const li = document.createElement('li'); li.className = 'res'; li.tabIndex = 0;
      li.innerHTML = `<div class="res-ref">${esc(refLabel(h.s, h.a))}</div><div class="res-text q-font" dir="rtl">${esc(ayahText(Q, h.s, h.a))}</div>`;
      li.addEventListener('click', async () => { if (await insertAyah(h.s, h.a, h.a, $('a-trans').checked)) $('ayah-dlg').close(); });
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') li.click(); });
      out.appendChild(li);
    }
  }

  // ---------------- Hadith ----------------
  const BOOKS = [
    { id: 'nawawi', file: '../hadith/data/nawawi.json', name: { ar: 'الأربعون النووية', en: "An-Nawawi's Forty" } },
    { id: 'umdah', file: '../hadith/data/umdah.json', name: { ar: 'عمدة الأحكام', en: 'Umdat al-Ahkam' } },
    { id: 'bulugh', file: '../hadith/data/bulugh.json', name: { ar: 'بلوغ المرام', en: 'Bulugh al-Maram' } },
    { id: 'enc', file: '../hadith/data/enc/core-ar.json', name: { ar: 'موسوعة الأحاديث', en: 'Hadith Encyclopedia' } },
  ];
  let hadithRows = null, hadithBook = get('notes.hadithBook', 'all');
  const partText = (p) => (p.segs ? p.segs.map((x) => x[1]).join('') : p.t || '').trim();
  async function loadHadith() {
    if (hadithRows) return hadithRows;
    const rows = [];
    for (const bk of BOOKS) {
      let d;
      try { d = await getJSON(bk.file); } catch (e) { continue; }
      if (bk.id === 'enc') {
        for (const h of d) rows.push({ book: bk, n: h.id, label: '', text: h.h, src: [h.a, h.g].filter(Boolean).join(' · ') });
      } else {
        for (const h of d.hadith) {
          const matn = h.parts.filter((p) => p.k === 'matn').map(partText).join('\n');
          const src = h.parts.filter((p) => p.k === 'src').map(partText).join(' ');
          rows.push({ book: bk, n: h.n, label: h.label || String(h.n), text: matn, src: [src, h.grade].filter(Boolean).join(' · ') });
        }
      }
    }
    for (const r of rows) r.k = ` ${plain(r.text)} `;
    hadithRows = rows;
    return rows;
  }
  function hadithRef(r) {
    return r.book.id === 'enc' ? `${r.book.name[lang]}` : `${r.book.name[lang]}، ${T.num(r.label)}`.replace('، ', lang === 'ar' ? '، ' : ', ');
  }
  function openHadithDialog() {
    keepRange();
    const chips = $('h-books'); chips.replaceChildren();
    for (const b of [{ id: 'all', name: { ar: T.all, en: T.all } }, ...BOOKS]) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'chip'; c.textContent = b.name[lang];
      c.setAttribute('aria-pressed', String(b.id === hadithBook));
      c.addEventListener('click', () => { hadithBook = b.id; put('notes.hadithBook', b.id); openHadithDialog(); hadithSearch(); });
      chips.appendChild(c);
    }
    if (!$('hadith-dlg').open) $('hadith-dlg').showModal();
    $('h-results').innerHTML = hadithRows ? '' : `<li class="res-head">${esc(T.loading)}</li>`;
    loadHadith().then(hadithSearch);
  }
  $('h-find').addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(hadithSearch, 250); });
  async function hadithSearch() {
    const out = $('h-results');
    const raw = $('h-find').value.trim();
    const q = plain(raw);
    const rows = await loadHadith();
    out.replaceChildren();
    if (!q) return;
    const pool = hadithBook === 'all' ? rows : rows.filter((r) => r.book.id === hadithBook);
    let hits;
    if (/^\d+$/.test(q)) hits = pool.filter((r) => r.book.id !== 'enc' && (String(r.n) === q || r.label === q));
    else {
      if (q.length < 2) return;
      const words = q.split(' ');
      hits = [];
      for (const r of pool) { if (words.every((w) => r.k.includes(w))) { hits.push(r); if (hits.length >= 50) break; } }
    }
    const head = document.createElement('li'); head.className = 'res-head';
    head.textContent = hits.length >= 50 ? T.more(50) : T.results(hits.length);
    out.appendChild(head);
    for (const r of hits) {
      const li = document.createElement('li'); li.className = 'res'; li.tabIndex = 0;
      li.innerHTML = `<div class="res-ref">${esc(hadithRef(r))}</div><div class="res-text h-font" dir="rtl">${esc(r.text.length > 420 ? `${r.text.slice(0, 420)}…` : r.text)}</div>`;
      li.addEventListener('click', () => { insertHadith(r); $('hadith-dlg').close(); });
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') li.click(); });
      out.appendChild(li);
    }
  }
  function insertHadith(r) {
    const text = esc(r.text).replace(/\n/g, '<br>');
    insertBlockHTML(`<figure class="h-card" contenteditable="false" data-book="${r.book.id}" data-n="${esc(r.n)}">`
      + `<div class="h-text h-font" dir="rtl" lang="ar">${text}</div>`
      + `<figcaption class="card-foot"><span class="ref">${esc(hadithRef(r))}${r.src ? ` <span class="src">(${esc(r.src)})</span>` : ''}</span>`
      + `<span class="card-btns">${cardBtn('remove')}</span></figcaption></figure>`);
  }

  // ---------------- Honorifics ----------------
  function insertText(t) { exec('insertText', t); }
  function openHonorMenu(btn) {
    keepRange();
    const items = T.honors.map((h) => ({ label: h, run: () => insertText(`${h} `) }));
    showPop(items, btn.getBoundingClientRect(), null);
  }

  // ---------------- @ and / suggestions ----------------
  const pop = $('pop');
  let popItems = [], popIdx = 0, popTrigger = null;   // popTrigger: {node, start, end} text to replace
  function showPop(items, rect, trigger) {
    popItems = items; popIdx = 0; popTrigger = trigger;
    if (!items.length) { hidePop(); return; }
    pop.replaceChildren();
    items.forEach((it, i) => {
      const d = document.createElement('div');
      d.className = 'pop-item' + (i === 0 ? ' on' : ''); d.setAttribute('role', 'option');
      d.innerHTML = `<div class="pop-label" dir="auto">${esc(it.label)}</div>${it.sub ? `<div class="pop-sub ${it.subClass || ''}" dir="auto">${esc(it.sub)}</div>` : ''}`;
      d.addEventListener('pointerdown', (e) => e.preventDefault());
      d.addEventListener('click', () => pick(i));
      pop.appendChild(d);
    });
    pop.hidden = false;
    const w = Math.min(380, innerWidth - 16);
    pop.style.width = `${w}px`;
    let x = document.dir === 'rtl' ? rect.right - w : rect.left;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    const below = rect.bottom + 6, h = pop.offsetHeight;
    const y = below + h > innerHeight - 8 && rect.top - h - 6 > 8 ? rect.top - h - 6 : below;
    pop.style.left = `${x}px`; pop.style.top = `${Math.max(8, y)}px`;
  }
  function hidePop() { pop.hidden = true; popItems = []; popTrigger = null; }
  function movePop(d) {
    popIdx = (popIdx + d + popItems.length) % popItems.length;
    [...pop.children].forEach((c, i) => c.classList.toggle('on', i === popIdx));
    pop.children[popIdx].scrollIntoView({ block: 'nearest' });
  }
  function pick(i) {
    const it = popItems[i]; if (!it) return;
    const trig = popTrigger;
    hidePop();
    restoreRange();
    if (trig) {
      // Remove the typed @... or /... first.
      const r = document.createRange();
      r.setStart(trig.node, trig.start); r.setEnd(trig.node, Math.min(trig.end, trig.node.length));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      document.execCommand('delete');
      keepRange();
    }
    it.run();
  }
  pop.addEventListener('pointerdown', (e) => e.preventDefault());
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.tool')) hidePop(); });

  function caretRect() {
    const sel = getSelection();
    if (!sel.rangeCount) return editor.getBoundingClientRect();
    const r = sel.getRangeAt(0).cloneRange();
    const rects = r.getClientRects();
    if (rects.length) return rects[rects.length - 1];
    const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    return el.getBoundingClientRect();
  }

  // Surahs whose Arabic or English name starts with (or contains) the typed text.
  const surahKeys = SURAHS.map((s) => ({ s, ar: plain(s.name), arNoAl: plain(s.name).replace(/^ال/, ''), en: s.tr.toLowerCase().replace(/[^a-z]/g, '').replace(/^al/, '') }));
  function findSurahs(q) {
    const a = plain(q).replace(/\s/g, ''), e = q.toLowerCase().replace(/[^a-z]/g, '').replace(/^al/, '');
    if (!a && !e) return [];
    const score = (k) => {
      if (a && (k.ar.replace(/\s/g, '') === a || k.arNoAl.replace(/\s/g, '') === a.replace(/^ال/, ''))) return 3;
      if (e && k.en === e) return 3;
      if (a && (k.ar.replace(/\s/g, '').startsWith(a) || k.arNoAl.replace(/\s/g, '').startsWith(a.replace(/^ال/, '')))) return 2;
      if (e && k.en.startsWith(e)) return 2;
      if (a && /\p{Script=Arabic}/u.test(a) && k.ar.includes(a)) return 1;
      if (e && e.length > 2 && k.en.includes(e)) return 1;
      return 0;
    };
    return surahKeys.map((k) => ({ k, sc: score(k) })).filter((x) => x.sc).sort((x, y) => y.sc - x.sc || x.k.s.id - y.k.s.id).slice(0, 6).map((x) => x.k.s);
  }
  // Suggestions for "@query".
  async function atItems(q) {
    q = q.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d)).replace(/\s+/g, ' ');
    let m = q.match(/^(\d{1,3})(?:[:.](\d{1,3})?(?:-(\d{1,3})?)?)?$/);
    let surahs = [], a = 0, b = 0, colon = /[:.]/.test(q);
    if (m) {
      const s = SURAHS[+m[1] - 1];
      if (s) surahs = [s];
      a = +m[2] || 0; b = +m[3] || 0;
    } else {
      m = q.match(/^(.+?)\s*(?:(\d{1,3})(?:-(\d{1,3})?)?)?$/);
      if (!m) return [];
      surahs = findSurahs(m[1]);
      a = +m[2] || 0; b = +m[3] || 0;
    }
    if (!surahs.length) return [];
    const Q = a ? await quranText() : null;
    const items = [];
    for (const s of surahs) {
      if (a) {
        if (a > s.verses) continue;
        const bb = b >= a ? Math.min(b, s.verses, a + MAX_AYAT - 1) : a;
        items.push({ label: `﴿${refLabel(s.id, a, bb)}﴾`, sub: ayahText(Q, s.id, a), subClass: 'q-font', run: () => insertAyah(s.id, a, bb, get('notes.withTrans') === '1') });
      } else {
        const name = lang === 'ar' ? s.name : `${s.tr} · ${s.name}`;
        items.push({ label: `${s.id}. ${name}`, sub: colon ? T.wholeSurah : T.wholeSurah, run: () => { insertText(`@${s.id}:`); setTimeout(checkTrigger, 0); } });
      }
    }
    return items;
  }
  function slashItems(q) {
    const nq = plain(q);
    const keys = Object.keys(T.cmds).filter((k) => !nq || plain(`${k} ${T.cmds[k]} ${CMD_WORDS[k]}`).split(' ').some((w) => w.startsWith(nq)));
    const honor = { salla: 'ﷺ', radi: 'رضي الله عنه', rahimahu: 'رحمه الله', alayhi: 'عليه السلام', azza: 'عز وجل' };
    return keys.map((k) => ({
      label: T.cmds[k],
      run: () => {
        if (honor[k]) insertText(`${honor[k]} `);
        else if (k === 'ayah') openAyahDialog();
        else if (k === 'hadith') openHadithDialog();
        else runCmd(k);
      },
    }));
  }
  let trigSeq = 0;
  async function checkTrigger() {
    const seq = ++trigSeq;
    const sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) { hidePop(); return; }
    const r = sel.getRangeAt(0), node = r.startContainer;
    if (node.nodeType !== 3 || !editor.contains(node)) { hidePop(); return; }
    const before = node.data.slice(0, r.startOffset);
    let m = before.match(/(?:^|[\s\u00a0])@([^@\n]{0,28})$/);
    if (m && !/\s{2}/.test(m[1])) {
      const items = await atItems(m[1]);
      if (seq !== trigSeq) return;
      showPop(items, caretRect(), { node, start: r.startOffset - m[1].length - 1, end: r.startOffset });
      return;
    }
    m = before.match(/(?:^|[\s\u00a0])\/([^\s/]{0,16})$/);
    if (m) { showPop(slashItems(m[1]), caretRect(), { node, start: r.startOffset - m[1].length - 1, end: r.startOffset }); return; }
    hidePop();
  }

  editor.addEventListener('input', () => { saveSoon(); checkTrigger(); });
  titleEl.addEventListener('input', saveSoon);
  titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); editor.focus(); } });
  editor.addEventListener('keydown', (e) => {
    if (!pop.hidden && popItems.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); movePop(1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); movePop(-1); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(popIdx); return; }
      if (e.key === 'Escape') { e.preventDefault(); hidePop(); return; }
    }
    // Tab moves between table cells.
    if (e.key === 'Tab') {
      const c = cellAtCaret();
      if (c) {
        e.preventDefault();
        const cells = [...c.closest('table').querySelectorAll('td, th')];
        const next = cells[cells.indexOf(c) + (e.shiftKey ? -1 : 1)];
        if (next) { const r = document.createRange(); r.selectNodeContents(next); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } else if (!e.shiftKey) { tableCmd('rowAdd'); }
      }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 's') { e.preventDefault(); saveNow(); }
    }
  });
  // Paste as plain text, so notes keep one clean look.
  editor.addEventListener('paste', (e) => {
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, t);
  });
  editor.addEventListener('drop', (e) => e.preventDefault());

  // ---------------- Copy, delete, toast ----------------
  async function copyText() {
    saveNow();
    const t = `${titleEl.value.trim()}\n\n${editor.innerText.replace(/\n{3,}/g, '\n\n').trim()}`.trim();
    try { await navigator.clipboard.writeText(t); toast(T.copied); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast(T.copied); } catch (err) { /* ignore */ }
      ta.remove();
    }
  }
  $('del-dlg').addEventListener('close', () => {
    if ($('del-dlg').returnValue !== 'yes' || !cur) return;
    try { localStorage.removeItem(KEY + cur.id); } catch (e) { /* ignore */ }
    clearTimeout(saveTimer); saveTimer = null; cur = null;
    if (noteLayer) { noteLayer.done(); noteLayer = null; }
    editor.innerHTML = ''; titleEl.value = '';
    const next = allNotes()[0];
    if (next && matchMedia('(min-width: 900px)').matches) openNote(next);
    else { $('app').classList.add('show-list'); renderList(); if (!next) newNote(); }
  });
  let toastTimer = null;
  function toast(t) {
    const el = $('toast'); el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  // Close dialogs by tapping outside them.
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  ['ayah-dlg', 'hadith-dlg', 'tafsir-dlg'].forEach((id) => $(id).addEventListener('close', () => restoreRange()));

  // ---------------- Start ----------------
  fillSurahSelect();
  buildTools();
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  $('home-btn').addEventListener('click', () => { saveNow(); Nav.home(); });
  $('lang-other').textContent = lang === 'ar' ? 'English' : 'العربية';
  $('lang-btn').addEventListener('click', () => { saveNow(); put('app.lang', lang === 'ar' ? 'en' : 'ar'); location.reload(); });

  const notes = allNotes();
  const last = notes.find((n) => n.id === get('notes.last')) || notes[0];
  if (last && matchMedia('(min-width: 900px)').matches) openNote(last);
  else renderList();
  if (!notes.length) newNote();
  // Fetch the Mushaf text in the background so @ suggestions show the ayah straight away.
  setTimeout(() => quranText().catch(() => {}), 800);

  // Kiosk: back to the start screen after the usual idle minutes (the note is saved first).
  const IDLE_MIN = KIOSK ? (parseInt(get('app.idleMin', '10'), 10) || 0) : 0;
  if (IDLE_MIN > 0) {
    let idle = null;
    const reset = () => { clearTimeout(idle); idle = setTimeout(() => { saveNow(); Nav.sleep(); }, IDLE_MIN * 60000); };
    ['pointerdown', 'keydown', 'wheel', 'scroll', 'input'].forEach((ev) => document.addEventListener(ev, reset, { passive: true, capture: true }));
    reset();
  }
})();
