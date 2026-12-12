// ------------------------------------------------------------------
// Search the Quran: by word, by root, by surah (name, number, or surah:ayah).
// Runs entirely on the device. data/search_data.js (tools/build_search.py) holds the Tanzil Simple
// text, used to match words, and the root of every word from the Quranic Arabic Corpus 0.4. Results
// show the app's own Uthmani text (data/quran_text.js) and open the ayah on its Mushaf page.
// Uses app.js: INDEX, EN, KIOSK, tx, num, surahName, surahTitle, ayahDigits, goToPage,
// loadPageContent, selectAyah, closeDrawer, $.
// ------------------------------------------------------------------

const SEARCH_PAGE = 60;                 // results shown at a time ("Show more" adds the next ones)
const search = { mode: 'word', data: null, loading: null, root: null, shown: 0, results: [] };

// Ayah numbering: global index 0..6235 <-> [surah, ayah]
const AYAH_START = [];                   // global index of each surah's first ayah
(() => { let g = 0; for (const s of INDEX.surahs) { AYAH_START.push(g); g += s.verses; } })();
function ayahRef(g) {
  let lo = 0, hi = AYAH_START.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (AYAH_START[m] <= g) lo = m; else hi = m - 1; }
  return [lo + 1, g - AYAH_START[lo] + 1];
}
// The Mushaf page where an ayah starts.
function ayahPage(s, a) {
  let lo = 0, hi = INDEX.pages.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    const [fs, fa] = INDEX.pages[m].first;
    if (fs < s || (fs === s && fa <= a)) lo = m; else hi = m - 1;
  }
  return lo + 1;
}

// ------------------------------------------------------------------
// Normalising Arabic for matching (the same rules as norm_word() in tools/build_search.py):
// no diacritics or Quranic marks; أ إ آ ٱ = ا, ؤ = و, ئ = ي, ى = ي, ة = ه; a bare hamza ء is dropped.
// ------------------------------------------------------------------
const DIAC_RE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
function normalize(t, dagger = '') {
  return t
    .replace(/ٱ/g, 'ا')
    .replace(/ٰ/g, dagger)          // the small (dagger) alif: dropped, or read as ا
    .replace(DIAC_RE, '')
    .replace(/[أإآٲٳ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/ء/g, '')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
// Roots: every hamza form and alif count as one letter, and spaces between letters are ignored.
const rootKey = (r) => r.replace(DIAC_RE, '').replace(/[اأإآءؤئٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/[^ء-ي]/g, '');

// ------------------------------------------------------------------
// Data: loaded on first use (it is part of the offline app, see sw.js)
// ------------------------------------------------------------------
function loadSearchData() {
  if (search.data) return Promise.resolve(search.data);
  if (!search.loading) {
    search.loading = new Promise((resolve, reject) => {
      const done = () => {
        const d = window.QURAN_SEARCH;
        if (!d) return reject(new Error('no data'));
        // One long string of normalised ayahs separated by newlines, plus where each ayah starts.
        const ayahs = d.simple.split('\n').map((t) => normalize(t));
        const starts = [];
        let pos = 0;
        for (const t of ayahs) { starts.push(pos); pos += t.length + 1; }
        search.data = {
          text: ayahs.join('\n'), starts,
          roots: d.roots, occ: d.occ, keys: d.roots.map(rootKey), decoded: new Map(),
        };
        resolve(search.data);
      };
      if (window.QURAN_SEARCH) return done();
      const s = document.createElement('script');
      s.src = 'data/search_data.js';
      s.onload = done;
      s.onerror = () => { search.loading = null; reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  return search.loading;
}

// Letters without the long vowels, to find a word in the Uthmani text when its spelling differs.
const skeleton = (t) => t.replace(/[اويى]/g, '');

// Uthmani words of an ayah, each with its normalised forms (computed when first needed).
const uthmaniCache = new Map();
function uthmaniWords(g) {
  if (!uthmaniCache.has(g)) {
    const [s, a] = ayahRef(g);
    const words = (window.QURAN_TEXT ? window.QURAN_TEXT[s - 1][a - 1] : '').split(' ').filter(Boolean);
    uthmaniCache.set(g, words.map((w) => {
      // Uthmani spellings: the small alif read as ا (العٰلمين), و or ى carrying it written ا
      // (الصلوٰة = الصلاة), and the small ya and waw written in full (إبرٰهـۧم = إبراهيم).
      const n2 = normalize(w.replace(/[وى]\u0670/g, 'ا').replace(/\u06E7/g, 'ي').replace(/\u06E5/g, 'و'), 'ا');
      return { w, n1: normalize(w), n2, sk: skeleton(n2) };
    }));
  }
  return uthmaniCache.get(g);
}

// "ayahDelta.word ayahDelta.word ..." -> [[ayah, word], ...]
function rootOccurrences(i) {
  const d = search.data;
  if (!d.decoded.has(i)) {
    let g = 0;
    d.decoded.set(i, d.occ[i].split(' ').map((x) => {
      const [dg, w] = x.split('.');
      g += +dg;
      return [g, w === undefined ? -1 : +w];
    }));
  }
  return d.decoded.get(i);
}

// ------------------------------------------------------------------
// The three searches. Each returns { items: [{ g, marks:Set<wordIndex> }], words } or a surah list.
// ------------------------------------------------------------------
function wordSearch(q, whole) {
  const d = search.data;
  const needle = normalize(q);
  if (!needle) return null;
  const terms = needle.split(' ');
  const byAyah = new Map();
  let count = 0;
  let from = 0;
  for (;;) {
    const i = d.text.indexOf(needle, from);
    if (i < 0) break;
    from = i + 1;
    if (whole) {
      // Ends where the word ends, and starts at the word's start or after a joined prefix (و ف ب ل ك ال).
      const after = d.text[i + needle.length];
      if (after && after !== ' ' && after !== '\n') continue;
      let ws = i;
      while (ws > 0 && d.text[ws - 1] !== ' ' && d.text[ws - 1] !== '\n') ws--;
      if (!PREFIXES.includes(d.text.slice(ws, i))) continue;
    }
    // Which ayah: binary search over the start offsets.
    let lo = 0, hi = d.starts.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d.starts[m] <= i) lo = m; else hi = m - 1; }
    count++;
    byAyah.set(lo, (byAyah.get(lo) || 0) + 1);
  }
  const items = [...byAyah.keys()].sort((a, b) => a - b).map((g) => {
    const marks = new Set();
    uthmaniWords(g).forEach((u, k) => {
      if (terms.some((t) => (whole ? endsAsWord(u, t) : u.n1.includes(t) || u.n2.includes(t)))) marks.add(k);
    });
    if (!marks.size) {
      // Spelled differently in the Uthmani text: compare the letters without long vowels.
      const sks = terms.map(skeleton).filter((t) => t.length > 1);
      uthmaniWords(g).forEach((u, k) => { if (sks.some((t) => u.sk.includes(t))) marks.add(k); });
    }
    return { g, marks };
  });
  return { items, count };
}
// "Whole word" still allows the joined letters و ف ب ل ك and ال in front (والكتاب for كتاب).
const PREFIXES = ['', 'و', 'ف', 'ب', 'ل', 'ك', 'ال', 'وال', 'فال', 'بال', 'كال', 'لل', 'ول', 'فل', 'وب', 'فب'];
function endsAsWord(u, t) { return PREFIXES.some((p) => u.n1 === p + t || u.n2 === p + t); }

function rootMatches(q) {
  const d = search.data;
  const key = rootKey(q);
  if (!key) return [];
  const exact = [], starts = [];
  d.keys.forEach((k, i) => { if (k === key) exact.push(i); else if (k.startsWith(key)) starts.push(i); });
  const out = [...exact, ...starts];
  // A word typed instead of a root: offer the roots of that word, from the Corpus.
  const n = normalize(q);
  if (n && n.length > 1 && !n.includes(' ')) {
    const seen = new Set(out);
    const fromWord = new Map();
    d.occ.forEach((_, i) => {
      if (seen.has(i)) return;
      for (const [g, w] of rootOccurrences(i)) {
        if (w < 0) continue;
        const u = uthmaniWords(g)[w];
        if (u && (endsAsWord(u, n))) { fromWord.set(i, (fromWord.get(i) || 0) + 1); break; }
      }
    });
    out.push(...[...fromWord.keys()]);
  }
  return out.slice(0, 40);
}

function rootSearch(i) {
  const byAyah = new Map();
  const occ = rootOccurrences(i);
  for (const [g, w] of occ) {
    if (!byAyah.has(g)) byAyah.set(g, new Set());
    if (w >= 0) byAyah.get(g).add(w);
  }
  return { items: [...byAyah.entries()].map(([g, marks]) => ({ g, marks })), count: occ.length };
}

function surahSearch(q) {
  const t = q.trim().replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
  // surah:ayah (2:255, 2 255, 2/255)
  const m = t.match(/^(\d{1,3})\s*[:/\s.-]\s*(\d{1,3})$/);
  if (m) {
    const s = +m[1], a = +m[2];
    if (s >= 1 && s <= 114 && a >= 1 && a <= INDEX.surahs[s - 1].verses) return { ayah: [s, a] };
  }
  const n = normalize(t);
  const latin = t.toLowerCase().replace(/[^a-z0-9]/g, '');
  const arLike = n.replace(/^سوره /, '').replace(/ /g, '');
  const list = INDEX.surahs.filter((s) => {
    if (/^\d+$/.test(t)) return String(s.id).startsWith(t);
    if (latin && /[a-z]/.test(latin)) return s.tr.toLowerCase().replace(/[^a-z0-9]/g, '').includes(latin);
    if (!arLike) return true;
    const name = normalize(s.name).replace(/ /g, '');
    return name.includes(arLike) || name.replace(/^ال/, '').startsWith(arLike.replace(/^ال/, ''));
  });
  return { surahs: list };
}

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------
function ayahSnippet(g, marks) {
  // Long ayahs: a window of words around the first match.
  const words = uthmaniWords(g);
  const first = marks.size ? Math.min(...marks) : 0;
  const MAX = 26;
  let lo = 0, hi = words.length;
  if (words.length > MAX) { lo = Math.max(0, first - 8); hi = Math.min(words.length, lo + MAX); lo = Math.max(0, hi - MAX); }
  const p = document.createElement('p');
  p.className = 'r-text';
  p.lang = 'ar';
  p.dir = 'rtl';
  if (lo > 0) p.append('… ');
  for (let k = lo; k < hi; k++) {
    if (marks.has(k)) {
      const mk = document.createElement('mark');
      mk.textContent = words[k].w;
      p.append(mk);
    } else p.append(words[k].w);
    if (k < hi - 1) p.append(' ');
  }
  if (hi < words.length) p.append(' …');
  else { const [, a] = ayahRef(g); p.append(` ﴿${ayahDigits(a)}﴾`); }
  return p;
}

function openAyah(s, a) {
  const p = ayahPage(s, a);
  closeSearch();
  goToPage(p);
  loadPageContent(p).then(() => selectAyah(s, a, p));
}

function renderMore() {
  const list = $('search-results');
  const end = Math.min(search.results.length, search.shown + SEARCH_PAGE);
  for (let i = search.shown; i < end; i++) {
    const { g, marks } = search.results[i];
    const [s, a] = ayahRef(g);
    const li = document.createElement('li');
    li.className = 'result';
    const ref = document.createElement('div');
    ref.className = 'r-ref';
    ref.textContent = `${surahName(s)} ${num(s)}:${num(a)} · ${tx('صفحة', 'Page')} ${num(ayahPage(s, a))}`;
    li.append(ref, ayahSnippet(g, marks));
    li.addEventListener('click', () => openAyah(s, a));
    list.appendChild(li);
  }
  search.shown = end;
  $('search-more').hidden = search.shown >= search.results.length;
}

function showAyahResults(res, what) {
  search.results = res.items;
  search.shown = 0;
  $('search-results').replaceChildren();
  const n = res.items.length;
  $('search-summary').textContent = n
    ? tx(`${what} · عدد المواضع: ${num(res.count)} · عدد الآيات: ${num(n)}`,
      `${what}: ${res.count} ${res.count === 1 ? 'match' : 'matches'} in ${n} ${n === 1 ? 'ayah' : 'ayahs'}`)
    : tx('لا توجد نتائج', 'No results');
  renderMore();
}

function renderRootChips(ids) {
  const box = $('root-chips');
  box.replaceChildren();
  for (const i of ids) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === search.root));
    b.innerHTML = '<span class="rc-root" lang="ar"></span><small></small>';
    b.querySelector('.rc-root').textContent = [...search.data.roots[i]].join(' ');
    b.querySelector('small').textContent = num(new Set(rootOccurrences(i).map(([g]) => g)).size);
    b.title = tx('عدد الآيات', 'Number of ayahs');
    b.addEventListener('click', () => { search.root = i; renderRootChips(ids); showAyahResults(rootSearch(i), tx(`الجذر ${search.data.roots[i]}`, `Root ${search.data.roots[i]}`)); });
    box.appendChild(b);
  }
}

function renderSurahs(res) {
  const list = $('search-results');
  list.replaceChildren();
  $('search-more').hidden = true;
  if (res.ayah) {
    const [s, a] = res.ayah;
    $('search-summary').textContent = '';
    search.results = [{ g: AYAH_START[s - 1] + a - 1, marks: new Set() }];
    search.shown = 0;
    renderMore();
    return;
  }
  $('search-summary').textContent = res.surahs.length ? '' : tx('لا توجد سورة بهذا الاسم أو الرقم', 'No surah with this name or number');
  for (const s of res.surahs) {
    const li = document.createElement('li');
    li.innerHTML = EN
      ? `<span class="num">${s.id}</span><span class="main"><div class="title">${s.tr}</div>
         <div class="sub">${s.type === 'meccan' ? 'Meccan' : 'Medinan'} · ${s.verses} ayahs · <span lang="ar">${s.name}</span></div></span>
         <span class="side">p. ${s.page}</span>`
      : `<span class="num">${s.id}</span><span class="main"><div class="title">${s.name}</div>
         <div class="sub">${s.type === 'meccan' ? 'مكية' : 'مدنية'} · ${s.verses} آية · ${s.tr}</div></span>
         <span class="side">ص ${s.page}</span>`;
    li.addEventListener('click', () => { closeSearch(); goToPage(s.page); });
    list.appendChild(li);
  }
}

const HINTS = {
  word: ['يُبحث دون تشكيل، وتُعدّ أشكال الهمزة والألف (أ إ آ ا) والتاء المربوطة والهاء والياء والألف المقصورة حرفًا واحدًا.',
    'Diacritics are ignored. Hamza and alif forms (أ إ آ ا), ة and ه, ى and ي count as one letter.'],
  root: ['اكتب حروف الجذر، مثل «رحم» أو «ك ت ب»، أو اكتب كلمة لتظهر جذورها.',
    'Type the root letters, such as «رحم» or «ك ت ب», or type a word to see its root.'],
  surah: ['اكتب اسم السورة أو رقمها، أو رقم السورة والآية مثل 2:255.',
    'Type a surah name or number, or a surah and ayah such as 2:255.'],
};
const PLACEHOLDERS = {
  word: ['كلمة أو عبارة، مثل: الصبر', 'A word or phrase, e.g. الصبر'],
  root: ['الجذر، مثل: رحم', 'A root, e.g. رحم'],
  surah: ['اسم السورة أو رقمها', 'Surah name or number'],
};

let searchTimer = null;
async function runSearch() {
  const q = $('search-input').value;
  try { localStorage.setItem('quran.search', JSON.stringify({ mode: search.mode, q, whole: $('search-whole').checked })); } catch (e) { /* ignore */ }
  $('root-chips').replaceChildren();
  $('search-results').replaceChildren();
  $('search-more').hidden = true;
  if (search.mode === 'surah') return renderSurahs(surahSearch(q));
  if (!q.trim()) { $('search-summary').textContent = ''; return; }
  if (!search.data) $('search-summary').textContent = tx('جارٍ التحميل…', 'Loading…');
  try { await loadSearchData(); } catch (e) {
    $('search-summary').textContent = tx('تعذّر تحميل بيانات البحث. اتصل بالإنترنت مرة واحدة ليُحفظ البحث على الجهاز.',
      'The search data could not be loaded. Connect to the internet once so search is saved on this device.');
    return;
  }
  if ($('search-input').value !== q) return;            // typed on meanwhile
  if (search.mode === 'word') {
    const res = wordSearch(q, $('search-whole').checked);
    if (res) showAyahResults(res, `«${q.trim()}»`);
  } else {
    const ids = rootMatches(q);
    if (!ids.length) { $('search-summary').textContent = tx('لا يوجد جذر بهذه الحروف', 'No root with these letters'); return; }
    if (!ids.includes(search.root)) search.root = ids[0];
    renderRootChips(ids);
    const i = search.root;
    showAyahResults(rootSearch(i), tx(`الجذر ${search.data.roots[i]}`, `Root ${search.data.roots[i]}`));
  }
}

function setMode(mode) {
  search.mode = mode;
  document.querySelectorAll('#search-panel .seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
  const k = EN ? 1 : 0;
  $('search-input').placeholder = PLACEHOLDERS[mode][k];
  $('search-hint').textContent = HINTS[mode][k];
  $('whole-row').hidden = mode !== 'word';
  // Surah names in English are typed left to right.
  $('search-input').dir = mode === 'surah' && EN ? 'ltr' : 'rtl';
  search.root = null;
  runSearch();
}

const searchOpen = () => $('search-panel').classList.contains('open');
function openSearch() {
  closeDrawer();
  $('search-panel').classList.add('open');
  $('search-panel').setAttribute('aria-hidden', 'false');
  $('scrim').classList.add('show');
  loadSearchData().catch(() => {});
  setTimeout(() => $('search-input').focus(), 250);
}
function closeSearch() {
  if (!searchOpen()) return;
  $('search-panel').classList.remove('open');
  $('search-panel').setAttribute('aria-hidden', 'true');
  $('scrim').classList.remove('show');
  $('search-input').blur();
}

document.addEventListener('DOMContentLoaded', () => {
  if (location.protocol === 'file:') return;
  if (KIOSK) document.querySelectorAll('.search-credits a').forEach((a) => a.replaceWith(document.createTextNode(a.textContent)));
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('quran.search') || '{}'); } catch (e) { /* ignore */ }
  $('search-input').value = saved.q || '';
  $('search-whole').checked = !!saved.whole;

  $('search-btn').addEventListener('click', () => (searchOpen() ? closeSearch() : openSearch()));
  $('search-close').addEventListener('click', closeSearch);
  $('scrim').addEventListener('click', closeSearch);
  document.querySelectorAll('#search-panel .seg button').forEach((b) => b.addEventListener('click', () => { setMode(b.dataset.mode); $('search-input').focus(); }));
  $('search-input').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 250); });
  $('search-form').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(searchTimer); runSearch(); $('search-input').blur(); });
  $('search-whole').addEventListener('change', runSearch);
  $('search-more').addEventListener('click', renderMore);
  $('search-lang').addEventListener('click', () => {
    try {
      localStorage.setItem('app.lang', EN ? 'ar' : 'en');
      sessionStorage.setItem('quran.reopenSearch', '1');
    } catch (e) { /* ignore */ }
    location.reload();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchOpen()) { closeSearch(); e.stopImmediatePropagation(); return; }
    if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f' || e.key === 'F' || e.key === '/') { e.preventDefault(); openSearch(); }
  }, true);

  setMode(['word', 'root', 'surah'].includes(saved.mode) ? saved.mode : 'word');
  let reopen = false;
  try { reopen = sessionStorage.getItem('quran.reopenSearch') === '1'; sessionStorage.removeItem('quran.reopenSearch'); } catch (e) { /* ignore */ }
  if (reopen || /(^|[#&])search(=|&|$)/.test(location.hash)) openSearch();
});
