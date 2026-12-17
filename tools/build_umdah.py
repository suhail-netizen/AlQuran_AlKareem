#!/usr/bin/env python3
"""Build the Hadith app's «عمدة الأحكام» section: launcher/hadith/data/umdah.json.

Sources (see the scripts that made them):
  source_data/hadith/umdah-text.json  the 414 hadith with their كتاب and باب (tools/umdah_source.py)
  source_data/hadith/umdah-red.json   the words the printed book sets in red, the Prophet's own words
                                      (tools/umdah_red_from_pdf.py)
Output: the same shape as nawawi.json (tools/build_hadith.py), plus
  "books": [{"name", "from", "to", "babs": [{"name", "from", "to"}]}]  the 19 كتاب and their أبواب
      (a باب named "" holds the hadith that come before a كتاب's first باب)
Each hadith's title is its باب (or its كتاب before the first باب). Each part is
  {"k": "matn", "segs": [[kind, text], ...]}  kind "p" = the Prophet's words (red in the book),
      "n" = narration put on its own line above (only a lead-in that ends with ":"), "c" = other narration
  {"k": "note", "segs": [...]}                a gloss on a word (the book's «التَّوْرُ: شِبْهُ الطَّسْتِ»),
      shown small; kind "p" there is the word explained (red in the book), "c" the explanation
The words are never changed here (asserted).
Run: python3 tools/build_umdah.py
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT = ROOT / 'source_data/hadith/umdah-text.json'
RED = ROOT / 'source_data/hadith/umdah-red.json'
OUT = ROOT / 'launcher/hadith/data/umdah.json'

src = json.loads(TEXT.read_text(encoding='utf-8'))
red = json.loads(RED.read_text(encoding='utf-8'))
NUM = re.compile(r'^[٠-٩]+ - ')


def paragraph_segs(par, flags):
    """Cut one paragraph into runs of red / not red words. Spaces go with the run that follows."""
    words = list(re.finditer(r'\S+', par))
    assert len(words) == len(flags)
    segs = []
    for i, (m, f) in enumerate(zip(words, flags)):
        a = 0 if i == 0 else words[i - 1].end()
        piece = par[a:m.end()]
        k = 'p' if f else 'c'
        if segs and segs[-1][0] == k:
            segs[-1][1] += piece
        else:
            segs.append([k, piece])
    segs[-1][1] += par[words[-1].end():]
    return segs


hadith, books = [], []
for h in src:
    n, text = h['n'], h['text']
    flags = [False] * len(text.split())
    for a, b in red[str(n)]:
        flags[a:b] = [True] * (b - a)
    m = NUM.match(text)
    assert m and int(m.group(0)[:-3].translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))) == n, n
    parts, at = [], 0
    for pi, par in enumerate(text.split('\n')):
        cnt = len(par.split())
        f = flags[at:at + cnt]
        at += cnt
        if pi == 0:                       # the number ("١٢ -") is shown in the card's star
            par, f = par[m.end():], f[2:]
        if not par.strip():
            continue
        segs = paragraph_segs(par, f)
        # A gloss after the hadith: a paragraph that is not the first, opens with the red word(s)
        # explained, has no red after its first ":" (the explanation), and quotes nobody.
        first = segs[0]
        colon = par.find(':')
        red_end = max((par.find(t) + len(t) for k, t in segs if k == 'p'), default=-1)
        is_note = (pi > 0 and first[0] == 'p' and '«' not in par and colon > 0
                   and red_end <= colon + 1)
        if not is_note and first[0] == 'c' and len(segs) > 1 and first[1].rstrip().endswith(':'):
            first[0] = 'n'
        parts.append({'k': 'note' if is_note else 'matn', 'segs': segs})
    assert at == len(flags), n
    # nothing lost or changed
    assert re.sub(r'\s+', '', ''.join(s[1] for p in parts for s in p['segs'])) == \
        re.sub(r'\s+', '', NUM.sub('', text, count=1)), n
    if not books or books[-1]['name'] != h['kitab']:
        books.append({'name': h['kitab'], 'from': n, 'to': n, 'babs': []})
    b = books[-1]
    b['to'] = n
    if not b['babs'] or b['babs'][-1]['name'] != h['bab']:
        b['babs'].append({'name': h['bab'], 'from': n, 'to': n})   # name "" = before the first باب
    b['babs'][-1]['to'] = n
    hadith.append({'n': n, 'title': h['bab'] or h['kitab'], 'parts': parts})

assert len(hadith) == 414 and len(books) == 19, (len(hadith), len(books))

data = {
    'id': 'umdah',
    'name': {'ar': 'عمدة الأحكام', 'en': 'Umdat al-Ahkam'},
    'author': {'ar': 'الحافظ عبد الغني بن عبد الواحد المقدسي (ت ٦٠٠ هـ)',
               'en': "Al-Hafiz Abd al-Ghani al-Maqdisi (d. 600 AH)"},
    # Draft points for Suhail to review, from the author's own preface and the book's contents.
    'intro': [
        {'head': {'ar': 'أحاديث الأحكام', 'en': 'Hadith of rulings'},
         'text': {'ar': 'جمع فيه المؤلف أحاديث الأحكام الفقهية، من الطهارة إلى العتق، في تسعة عشر كتابًا.',
                  'en': 'The author gathered the hadith on rulings of law, from purification to the freeing of slaves, in nineteen books.'}},
        {'head': {'ar': 'من الصحيحين', 'en': 'From the two Sahihs'},
         'text': {'ar': 'اختارها مما اتفق عليه الإمامان البخاري ومسلم، فهي من أصح الحديث.',
                  'en': 'He chose them from what both al-Bukhari and Muslim narrated, so they are among the most authentic hadith.'}},
        {'head': {'ar': 'متن للحفظ والدرس', 'en': 'A text to memorise and study'},
         'text': {'ar': 'تلقاه العلماء بالقبول، فحفظه طلاب العلم وشرحه الأئمة جيلًا بعد جيل.',
                  'en': 'Scholars received it with acceptance: students memorise it and the imams have explained it generation after generation.'}},
    ],
    'edition': {'ar': 'متون طالب العلم، تحقيق د. عبد المحسن بن محمد القاسم',
                'en': "Mutun Talib al-Ilm, edited by Dr Abd al-Muhsin al-Qasim"},
    'source': {'name': {'ar': 'حديث إم في (Hadithmv)', 'en': 'Hadithmv'},
               'url': 'https://hadithmv.github.io/books-uc/HDT-umdathulAhkam.html'},
    'books': books,
    'hadith': hadith,
}
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
notes = sum(p['k'] == 'note' for h in hadith for p in h['parts'])
print(f'{len(hadith)} hadith, {len(books)} books, {notes} glosses -> {OUT.relative_to(ROOT)} '
      f'({OUT.stat().st_size // 1024} KB)')
