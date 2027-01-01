#!/usr/bin/env python3
"""Build the Hadith app's بلوغ المرام section from the source text.

Source: source_data/hadith/bulugh-shamela-9111.json, the page text of
«بلوغ المرام من أدلة الأحكام» by Ibn Hajar al-Asqalani (d. 852 AH), edited by Samir al-Zuhairi
(Dar al-Falaq, Riyadh, 7th ed. 1424 AH), from al-Maktaba al-Shamila: https://shamela.ws/book/9111
Read Dec 17 2026 in a browser on Suhail's computer (shamela.ws is blocked from the build container):
all 1,522 pages, one record per page: {"p": page, "paras": [paragraph text], "notes": [footnotes]}.
In the paragraphs a footnote mark is written {n}, words the site shows in its "c4" style are inside ❮ ❯,
and ⦗n⦘ marks a page of the printed book.

Output: launcher/hadith/data/bulugh.json (same schema as the other sections, see build_hadith.py),
plus "books" (كتاب and باب ranges, by position in "hadith") for the كتاب / باب pickers:
  books   [{"name", "from", "to", "babs": [{"name", "from", "to"}]}]  from/to are hadith "n" values
  hadith  [{"n", "label", "title", "grade"?, "parts": [{"k": "matn" | "src", "t"}]}]
          title  its باب (or كتاب when the hadith comes before the first باب), as in عمدة الأحكام
          n      1, 2, 3 … in order (unique, used for links and "go to number")
          label  the number as the book prints it: "1", "189–190" (two in one), "203 (أ)" (al-Zuhairi's additions)
          grade  al-Zuhairi's verdict from his first footnote that gives one (صحيح، حسن، ضعيف …), if any
The book's words are never changed: only footnote marks, printed-page marks and the ❮ ❯ style marks are taken out, and each
hadith is split into the text (matn) and Ibn Hajar's note on who reported it (src). The footnotes
themselves (al-Zuhairi's takhrij) are not shown; only the grade is taken from them.
Run: python3 tools/build_bulugh.py
"""
import json
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'source_data/hadith/bulugh-shamela-9111.json'
OUT = ROOT / 'launcher/hadith/data/bulugh.json'
URL = 'https://shamela.ws/book/9111'

AR_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
VOWELS = re.compile('[\u064B-\u0652\u0670]')


def nfc(s):
    return unicodedata.normalize('NFC', s)


def bare(s):
    return VOWELS.sub('', s)


def num(s):
    return int(s.translate(AR_DIGITS))


pages = json.loads(SRC.read_text(encoding='utf-8'))
assert len(pages) == 1522, len(pages)

# The author's introduction (page 2): the terms he uses for the collectors.
INTRO_TERMS = nfc(pages['2']['paras'][4])
assert INTRO_TERMS.startswith('فالمراد بالسبعة'), INTRO_TERMS[:20]

HADITH = re.compile(r'^([٠-٩]+)\s*-\s*(?:و\s*([٠-٩]+)\s*-\s*)?(?:\((أ|ب)\)\s*)?')
BOOK = re.compile(r'^كِ?تَابُ?\s')
BAB = re.compile(r'^(?:بَابُ?\s|فَصْلٌ$|أَحَادِيثُ?َ?\s)')
SKIP = {'يَتْلُوهُ فِي الْجُزْءِ الثَّانِي', 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ'}
MARKS = re.compile(r'\s*\{\d+\}|\s*⦗[^⦘]*⦘\s*')
# Ibn Hajar's note on who reported a hadith starts with one of these words.
SRC_WORDS = ('رواه', 'متفق', 'أخرجه', 'أخرجاه', 'أخرجهما', 'رواهما', 'وصححه', 'صححه', 'وضعفه', 'وإسناده', 'ورجاله', 'وسنده', 'وأعله')
# A paragraph after the note that gives another wording ("and in Muslim's: …") is hadith text again
# (it has « » or "…:"); one like «وفي آخره إدراج» is a note.
VARIANT = re.compile(r'^(?:وفي|في|زاد|وزاد|ولل|ول|وله|ولها|ولهما|وعند|وعن|وهو عند)\s?')
GRADE = re.compile(r'^(?:حديث\s+)?(صحيح|حسن|ضعيف|منكر|موضوع|شاذ)'
                   r'((?:\s+(?:جدا|جدًا|لغيره|بشواهده|بطرقه وشواهده|بطرقه|مرفوعا|مرفوعًا|موقوفا|موقوفًا|بما قبله|بهذا اللفظ))?)')


def clean(t):
    t = MARKS.sub(' ', t).replace('❮', '').replace('❯', '')
    return re.sub(r'\s+', ' ', t).strip()


def note_map(page):
    out = {}
    for n in page['notes']:
        m = re.match(r'^\(([٠-٩0-9]+)\)\s*-?\s*(.*)$', n, re.S)
        if m:
            out[num(m.group(1))] = nfc(m.group(2).strip())
    return out


books, hadith, cur = [], [], None
seen_text = []  # every paragraph kept, to check that nothing is lost


def new_book(name):
    books.append({'name': name, 'babs': [{'name': '', 'start': len(hadith)}]})


def new_bab(name):
    b = books[-1]['babs']
    if b[-1]['name'] == '' and b[-1]['start'] == len(hadith):
        b.pop()  # no hadith came before the first باب
    b.append({'name': name, 'start': len(hadith)})


for p in range(3, 1522):
    page = pages[str(p)]
    notes = note_map(page)
    for raw in page['paras']:
        x = nfc(raw)
        t = clean(x)
        if not t or t in SKIP:
            continue
        if BOOK.match(t) and len(t) < 45:
            new_book(re.sub(r'\s*\{\d+\}', '', x).strip())
            cur = None
            continue
        if BAB.match(t) and len(t) < 90:
            new_bab(t.rstrip(':').strip())
            cur = None
            continue
        m = HADITH.match(t)
        if m:
            label = str(num(m.group(1)))
            if m.group(2):
                label += '–' + str(num(m.group(2)))
            if m.group(3):
                label += f' ({m.group(3)})'
            cur = {'n': len(hadith) + 1, 'label': label, 'notes': [], 'paras': []}
            hadith.append(cur)
            t = t[m.end():].strip()
        if cur is None:
            # A line under a باب heading, before its first hadith (only باب الإقرار: «فيه الذي قبله وما أشبهه»).
            bab = books[-1]['babs'][-1]
            assert 'note' not in bab, (p, t[:40])
            bab['note'] = t
            continue
        cur['paras'].append(t)
        seen_text.append(t)
        cur['notes'] += [notes[int(k)] for k in re.findall(r'\{(\d+)\}', x) if int(k) in notes]


def split_parts(paras):
    """Split a hadith's paragraphs into text (matn) and Ibn Hajar's notes (src), sentence by sentence."""
    parts, had_src = [], False
    for i, para in enumerate(paras):
        if i == 0 or not had_src:
            kind = 'matn'
        else:
            kind = 'matn' if ('«' in para or (VARIANT.match(bare(para)) and ':' in para)) else 'src'
        for s in re.split(r'(?<=\.)\s+', para):
            b = bare(s)
            if b.startswith(SRC_WORDS) or (kind == 'src' and '«' not in s):
                k = 'src' if (b.startswith(SRC_WORDS) or kind == 'src') else 'matn'
            else:
                k = 'matn' if ('«' in s or kind == 'matn') else 'src'
            if k == 'src':
                had_src = True
            kind = k
            if parts and parts[-1]['k'] == k and not (k == 'matn' and parts[-1].get('para') != i):
                parts[-1]['t'] += ' ' + s
            else:
                parts.append({'k': k, 't': s, 'para': i})
    for q in parts:
        q.pop('para')
    return parts


# Who is speaking (Suhail, Dec 15 and 17 2026; the rule of النووية): only the Prophet's own words are in the
# title colour, everything else (narrator, a companion's question, a later scholar, a book's name) in the
# narration colour. Each matn part gets "segs": [kind, text] with "p" the Prophet's words, "n" the lead-in
# before them (shown on its own line), "c" other narration. The book puts the Prophet's words in « »; these
# rules sort out the rest (words written without vowel marks; letters never change, asserted):
#  - «…» right after في / وفي / عند names a book or collector («الصحيحين», «الموطأ») → narration.
#  - NOT_PROPHET: quotes that are someone else's words, a phrase of the adhan, a surah's name, or a report
#    in the narrator's words.
#  - UNBALANCED: parts where the source's « » don't pair up; the Prophet's words are listed by first and last
#    words ("END" = to the end of the part, "ALL" = the whole part).
NOT_PROPHET = {
    '65': ['أنه رخص'], '153': ['والشمس مرتفعة'], '182': ['حي على الصلاة'], '270': ['سبحانك اللهم'],
    '450': ['ق والقرآن'], '455': ['هل أتاك', 'سبح اسم ربك'], '803': ['نهى عن بيع وشرط'], '1077': ['أن امرأة ثابت'],
    '1185': ['لو اشترك'], '1574': ['اللهم إني أسألك'],
    # Jan 1 2027: a companion's or a later scholar's words, or a word of the prayer.
    '134': ['إذا كانت بالرجل'],
    '279': ['آمين'],
    '363': ['هذا خطأ'],
    '564': ['لتعلموا أنها سنة'],
    '607': ['ليس في البقر العوامل'],
    '940': ['إنما العمرى التي أجاز'],
    '1045': ['لا يكون المهر'],
    '1233': ['ادرأوا الحدود'],
    '1449': ['ما ترك رسول الله'],
}
UNBALANCED = {
    '65': [], '208': [('إذا كان الدرع', 'END')], '277': [('لا تجزي', 'END')], '341': [], '373': [],
    '599': [('في أربع وعشرين', 'END'), 'ALL'], '603': [('ليس في العبد', 'END')], '629': [],
    '692': [('لا تصوموا', 'END')], '815': [('إن الله هو المسعر', 'END')], '970': [('إن الله تصدق', 'END')],
    '1040': [('أيما امرأة', 'END')], '1161': [('أمك', 'أمك'), ('أمك', 'أمك'), ('أمك', 'أمك'), ('أباك', 'END')],
    '1281': [('اغزوا بسم الله', 'END'), 'ALL'], '1313': [('يجير عليهم', 'END')], '1316': [],
    '1446': [('المكاتب عبد', 'END')],
}
# The Prophet's words where the source has no « » at all (first and last words, as in UNBALANCED).
NO_QUOTES = {
    '856': [('من ابتاع نخلا', 'END')], '908': [('الشفعة كحل العقال', 'كحل العقال')],
    '973': [('من أودع وديعة', 'فليس عليه ضمان')], '1058': [('إذا اجتمع داعيان', 'END')],
    '1117': [('لا تحد امرأة', 'END')],
    # Jan 1 2027
    '139': [('لتجلس في مركن', 'END')],
    '598': [('أن الله قد افترض', 'END')],
    '793': [('اشتريها وأعتقيها', 'END')],
    '857': [('من أسلف في تمر', 'END')],
    '933': [('وأما خالد', 'END')],
    '1026': [('إذا أطال أحدكم', 'END')],
    '1110': [('طلقها', 'طلقها'), ('فأمسكها', 'فأمسكها')],
    '1166': [('والجارية عند', 'END')],
}


def bare_map(t):
    """The text without vowel marks, and for each of its letters the index in t."""
    b, idx = [], []
    for i, ch in enumerate(t):
        if not VOWELS.match(ch):
            b.append(ch)
            idx.append(i)
    return ''.join(b), idx


def quote_spans(t, label):
    """(start, end) of the Prophet's words in t, end exclusive, « » included."""
    assert t.count('«') == t.count('»'), (label, t[:60])
    spans, depth, start = [], 0, 0
    for i, ch in enumerate(t):
        if ch == '«':
            if depth == 0:
                start = i
            depth += 1
        elif ch == '»' and depth:
            depth -= 1
            if depth == 0:
                spans.append((start, i + 1))
    out = []
    for a, e in spans:
        q = bare(t[a + 1:e - 1]).strip()
        before = bare(t[:a]).rstrip()
        if re.search(r'(?:^|\s)و?(?:في|عند)$', before):
            continue
        if any(q.startswith(x) for x in NOT_PROPHET.get(label, [])):
            continue
        out.append((a, e))
    return out


def listed_spans(t, rules):
    b, idx = bare_map(t)
    out, pos = [], 0
    for r in rules:
        first, last = r
        i = b.find(first, pos)
        assert i >= 0, (first, b[:60])
        if last == 'END':
            out.append((idx[i], len(t)))
            pos = len(b)
        else:
            j = b.find(last, i) + len(last)
            out.append((idx[i], idx[j - 1] + 1))
            pos = j
    # Take in the last letter's vowel marks, and the « » around the words where the source has them.
    wide = []
    for a, e in out:
        while e < len(t) and (VOWELS.match(t[e]) or t[e] == '»'):
            e += 1
        if a > 0 and t[a - 1] == '«':
            a -= 1
        wide.append((a, e))
    return wide


def segs_for(t, spans):
    segs, at = [], 0
    for a, e in spans:
        if a > at:
            segs.append(['c', t[at:a]])
        segs.append(['p', t[a:e]])
        at = e
    if at < len(t):
        segs.append(['c', t[at:]])
    # The lead-in before the Prophet's first words goes on its own line (as in النووية).
    if len(segs) > 1 and segs[0][0] == 'c' and segs[1][0] == 'p':
        segs[0][0] = 'n'
    assert ''.join(x[1] for x in segs) == t
    return segs


def colour(rec):
    rules = UNBALANCED.get(rec['label']) or NO_QUOTES.get(rec['label'], [])
    started = False  # 'ALL': the Prophet's words started in an earlier paragraph and go on
    for q in (q for q in rec['parts'] if q['k'] == 'matn'):
        t = q['t']
        here = [r for r in rules if r != 'ALL' and r[0] in bare(t)]
        if (t.count('«') != t.count('»') or rec['label'] in NO_QUOTES) and here:
            started = True
            spans = listed_spans(t, here)
        elif started and 'ALL' in rules:
            spans = [(0, len(t))]
        elif t.count('«') != t.count('»'):
            assert rec['label'] in UNBALANCED, (rec['label'], t[:60])
            spans = []
        else:
            spans = quote_spans(t, rec['label'])
        q['segs'] = segs_for(t, spans)

# Slips in the source's typing that change the meaning, corrected from صحيح مسلم and other copies of the book (Dec 31 2026).
SLIPS = {
    3: ('قَالَ رَسُولُ -', 'قَالَ رَسُولُ اللَّهِ -'),
    761: ('فَإِذَا زَادَتِ الشَّمْسُ', 'فَإِذَا زَالَتِ الشَّمْسُ'),
    840: ('أَنَّ رَسُولَ -', 'أَنَّ رَسُولَ اللَّهِ -'),
    1077: ('طَلَّقَ بَعْدَ أَنْ يَمَسَّ', 'طَلَّقَ قَبْلَ أَنْ يَمَسَّ'),
}

out_hadith = []
for h in hadith:
    rec = {'n': h['n'], 'label': h['label'], 'title': ''}
    for note in h['notes']:
        g = GRADE.match(bare(note))
        if g:
            rec['grade'] = (g.group(1) + g.group(2)).replace('جدًا', 'جدا').replace('مرفوعًا', 'مرفوعا').replace('موقوفًا', 'موقوفا')
            break
    rec['parts'] = split_parts(h['paras'])
    colour(rec)
    out_hadith.append(rec)

# Nothing lost or changed: the parts put back together hold exactly the kept paragraphs' letters.
ws = lambda s: re.sub(r'\s+', '', s)
assert ws(''.join(q['t'] for r in out_hadith for q in r['parts'])) == ws(''.join(seen_text)), 'text changed'
for r in out_hadith:
    if r['n'] in SLIPS:
        old, new = SLIPS[r['n']]
        found = 0
        for q in r['parts']:
            for x in q.get('segs', []):
                found += x[1].count(old)
                x[1] = x[1].replace(old, new)
            if 't' in q:
                q['t'] = q['t'].replace(old, new)
        assert found == 1, r['n']
missing = set(UNBALANCED) - {r['label'] for r in out_hadith if any(q['t'].count('«') != q['t'].count('»') for q in r['parts'] if q['k'] == 'matn')}
assert not missing, missing

# Arabic punctuation (Suhail, Dec 17 2026): shamela's text uses the Latin ? , ; in the Arabic; shown as ؟ ، ؛.
# Only these marks change, never a letter (a comma between two digits stays).
AR_PUNCT = re.compile(r'\?|;|(?<![0-9٠-٩]),|,(?![0-9٠-٩])')


def ar_punct(t):
    return AR_PUNCT.sub(lambda m: {'?': '؟', ';': '؛', ',': '،'}[m.group()], t)


for r in out_hadith:
    for q in r['parts']:
        q['t'] = ar_punct(q['t'])
        for sg in q.get('segs', []):
            sg[1] = ar_punct(sg[1])
        if 'segs' in q:
            assert ''.join(x[1] for x in q['segs']) == q['t']

# كتاب and باب ranges as hadith numbers.
out_books = []
for bk in books:
    babs = [b for b in bk['babs']]
    rng = []
    for j, b in enumerate(babs):
        start = b['start']
        end = babs[j + 1]['start'] if j + 1 < len(babs) else None
        rng.append((b['name'], start, end, b.get('note')))
    out_books.append({'name': bk['name'], 'babs': rng})
flat = []
for bk in out_books:
    for name, s, e, note in bk['babs']:
        flat.append([bk, name, s, e, note])
for i, f in enumerate(flat):
    if f[3] is None:
        f[3] = flat[i + 1][2] if i + 1 < len(flat) else len(out_hadith)
final_books = []
for bk in out_books:
    babs = [dict({'name': name, 'from': s + 1, 'to': e}, **({'note': note} if note else {}))
            for (b2, name, s, e, note) in flat if b2 is bk and e > s]
    final_books.append({'name': bk['name'], 'from': babs[0]['from'], 'to': babs[-1]['to'], 'babs': babs})
for bk in final_books:
    for b in bk['babs']:
        for h in out_hadith[b['from'] - 1:b['to']]:
            h['title'] = b['name'] or bk['name']
assert final_books[0]['from'] == 1 and final_books[-1]['to'] == len(out_hadith)
for a, b in zip(final_books, final_books[1:]):
    assert a['to'] + 1 == b['from'], (a['name'], b['name'])

data = {
    'id': 'bulugh',
    'name': {'ar': 'بلوغ المرام من أدلة الأحكام', 'en': 'Bulugh al-Maram'},
    'author': {'ar': 'الحافظ ابن حجر العسقلاني (ت ٨٥٢ هـ)', 'en': 'Al-Hafiz Ibn Hajar al-Asqalani (d. 852 AH)'},
    'edition': {'ar': 'تحقيق سمير بن أمين الزهيري، دار الفلق، الرياض، الطبعة السابعة ١٤٢٤ هـ',
                'en': 'Edited by Samir al-Zuhairi, Dar al-Falaq, Riyadh, 7th ed. 1424 AH'},
    'source': {'name': {'ar': 'المكتبة الشاملة', 'en': 'al-Maktaba al-Shamila'}, 'url': URL},
    'intro': [
        {'head': {'ar': 'الكتاب', 'en': 'The book'},
         'text': {'ar': 'مختصر جمع فيه ابن حجر أصول أحاديث الأحكام، مرتبة على أبواب الفقه من الطهارة إلى الجامع، وبيّن عقب كل حديث من أخرجه من الأئمة.',
                  'en': 'Ibn Hajar\'s concise collection of the hadith behind the rulings of fiqh, arranged by chapter from purification to a closing chapter on manners, with who reported each hadith after it.'}},
        {'head': {'ar': 'مصطلحاته', 'en': 'His terms'},
         'text': {'ar': INTRO_TERMS,
                  'en': '"The seven": Ahmad, al-Bukhari, Muslim, Abu Dawud, al-Tirmidhi, al-Nasa\'i and Ibn Majah; "the six": all but Ahmad; "the five": all but al-Bukhari and Muslim; "the four": the last four; "the three": Abu Dawud, al-Tirmidhi and al-Nasa\'i; "agreed upon": al-Bukhari and Muslim.'}},
        {'head': {'ar': 'الحكم', 'en': 'Grades'},
         'text': {'ar': 'الحكم المكتوب على كل حديث (صحيح، حسن، ضعيف …) هو حكم المحقق سمير الزهيري في حاشية هذه الطبعة.',
                  'en': 'The grade shown on each hadith (sahih, hasan, da\'if …) is the editor Samir al-Zuhairi\'s, from his footnotes in this edition.'}},
    ],
    'books': final_books,
    'hadith': out_hadith,
}
import sys  # noqa: E402
import vowel_books  # noqa: E402
if '--plain' in sys.argv:            # the text before the missing marks are added, for build_hadith_spoken.py
    OUT = pathlib.Path(sys.argv[-1])
else:
    vowel_books.apply('bulugh', data)
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'{len(out_hadith)} hadith, {len(final_books)} books, {sum(len(b["babs"]) for b in final_books)} babs, '
      f'{sum(1 for h in out_hadith if "grade" in h)} graded -> {OUT}')
