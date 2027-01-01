#!/usr/bin/env python3
"""Build the Hadith app's data from the source text.

Source: source_data/hadith/nawawi-takwin.txt, the page text of الأربعون النووية from
takw.in (تكوين الراسخين), copied Dec 15 2026. The copy was checked against the live page
(same length and the same SHA-256 after Unicode NFC normalisation).

Output: launcher/hadith/data/nawawi.json, one record per hadith:
  n         number, 1-50 (43-50 are Ibn Rajab's additions in جامع العلوم والحكم, flagged "extra")
  title     the heading as the source gives it, e.g. "الحديث الأول"
  subtitle  a name the source adds after a heading (only hadith 9)
  parts     paragraphs in order, each {"k": "matn" | "src", "t": text}
The words are never changed here, only split into hadiths and paragraphs, apart from the vowel marks
listed in VOWELS.
English translation (hadith 1-42 only): source_data/hadith/nawawi-en-nawawis40hadith.txt, from
https://www.nawawis40hadith.com/nw/ (© Salaf.Com), copied Dec 15 2026 and checked hadith by hadith
against the live pages (SHA-256 after NFC). Format: "#n | title | Related by …", then its paragraphs;
⟦ ⟧ mark the words the site sets in bold (the Prophet's words). Added to each record as "en":
  {"title", "rel", "parts": [{"k": "narr" | "text" | "src", "t"}]}
Run: python3 tools/build_hadith.py
"""
import json
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'source_data/hadith/nawawi-takwin.txt'
OUT = ROOT / 'launcher/hadith/data/nawawi.json'
URL = 'https://takw.in/reader.php?matn=%D8%A7%D9%84%D8%A3%D8%B1%D8%A8%D8%B9%D9%8A%D9%86-%D8%A7%D9%84%D9%86%D9%88%D9%88%D9%8A%D8%A9'

text = unicodedata.normalize('NFC', SRC.read_text(encoding='utf-8'))
lines = text.split('\n')
assert lines[0] == 'الأربعون النووية' and lines[1] == '﷽', 'unexpected source header'

# A paragraph that starts like this is the source note (who narrated it, its grading).
SRC_START = re.compile(r'^(?:رَواهُ|رواه|حَدِيثٌ|حديث)\s')
# A source note that follows the matn on the same line is split off.
INLINE_SRC = re.compile(r'(?<=[».])\s+(?=رَواهُ\s)')
# Hadith 27: a second narration («وعن وابصة…») follows its source note on the same line.
INLINE_MATN = re.compile(r'(?<=\.)\s+(?=وَعَنْ\s)')

hadith, cur = [], None
for line in lines[2:]:
    if not line.strip():
        continue
    if line.startswith('الحديث '):
        m = re.match(r'^(الحديث [^«]*?)\s*(«.*»)?$', line)
        cur = {'n': len(hadith) + 1, 'title': m.group(1).strip()}
        if m.group(2):
            cur['subtitle'] = m.group(2)
        if cur['n'] > 42:
            cur['extra'] = True
        cur['parts'] = []
        hadith.append(cur)
        continue
    pieces = []
    for a in INLINE_SRC.split(line):
        pieces.extend(INLINE_MATN.split(a))
    for p in pieces:
        p = p.strip()
        if p:
            cur['parts'].append({'k': 'src' if SRC_START.match(p) else 'matn', 't': p})

assert len(hadith) == 50, len(hadith)


def bare(s):
    return re.sub(r'\s+', '', s)


# Nothing lost or changed: the records put back together hold exactly the source's letters.
joined = ''.join(h['title'] + h.get('subtitle', '') + ''.join(p['t'] for p in h['parts']) for h in hadith)
assert bare(joined) == bare(''.join(lines[2:])), 'text changed while splitting'

# Vowel marks corrected after review: {hadith: [(source, corrected)]}. The letters must stay the same.
VOWELS = {
    # Both are valid; kasra is the reported form (النهاية, through مجمع بحار الأنوار). Suhail's review, Dec 28 2026.
    29: [('بِمَلاكِ', 'بِمِلاكِ')],
}
for n, pairs in VOWELS.items():
    for a, b in pairs:
        a, b = (unicodedata.normalize('NFC', x) for x in (a, b))
        assert re.sub('[\u064b-\u0652]', '', a) == re.sub('[\u064b-\u0652]', '', b), 'letters changed'
        assert sum(p['t'].count(a) for p in hadith[n - 1]['parts']) == 1, f'hadith {n}: {a} not found once'
        for p in hadith[n - 1]['parts']:
            p['t'] = p['t'].replace(a, b)

# Who is speaking (Suhail, Dec 15 2026): the Prophet's own words are shown in the title colour and
# everything else (the narrator, a companion's question, Jibril, a later saying) in the narration
# colour. Hadith that are only "narration + « Prophet's words »" need nothing here: the app splits
# them at the « ». These hadith mix both inside one quotation, or have no « », so the Prophet's
# words are listed. Each entry is (first words, last words), written WITHOUT vowel marks; the
# span runs from the first words to the end of the last words. Everything else stays narration.
# The letters are never changed (asserted below). Cross-checked on sunnah.com (Dec 15 2026).
PROPHET = {
    2: [('الإسلام أن تشهد', 'سبيلا.'), ('أن تؤمن بالله', 'وشره.'), ('أن تعبد الله', 'يراك.'),
        ('ما المسئول عنها', 'السائل.'), ('أن تلد الأمة', 'البنيان.'),
        ('يا عمر أتدري', 'السائل؟'), ('فإنه جبريل', 'دينكم')],
    7: [('الدين النصيحة.',), ('لله، ولكتابه', 'وعامتهم')],
    16: [('لا تغضب',), ('لا تغضب',)],
    19: [('يا غلام', 'الصحف')],
    21: [('قل: آمنت', 'استقم')],
    22: [('نعم',)],
    25: [('أوليس قد جعل', 'في بضع أحدكم صدقة.'), ('أرأيتم لو وضعها', 'كان له أجر')],
    27: [('جئت تسأل عن البر؟',), ('استفت قلبك', 'أفتوك')],
    28: [('أوصيكم بتقوى', 'ضلالة')],
    29: [('لقد سألت عن عظيم', 'وتحج البيت'), ('ألا أدلك على أبواب', 'جوف الليل'),
         ('﴿تتجافى', 'المضاجع﴾'), ('﴿يعملون﴾',), ('ألا أخبرك برأس الأمر', 'سنامه؟'), ('رأس الأمر الإسلام', 'الجهاد'),
         ('ألا أخبرك بملاك ذلك كله؟',), ('كف عليك هذا.',), ('ثكلتك أمك', 'وجوههم'), ('إلا حصائد', 'ألسنتهم؟!')],
    40: [('كن في الدنيا', 'سبيل')],
    45: [('إن الله ورسوله حرم', 'والأصنام'), ('لا، هو حرام',), ('قاتل الله اليهود', 'ثمنه')],
    50: [('لا يزال لسانك', 'عز وجل')],
}
_MARKS = re.compile('[\u064b-\u065f\u0670\u0640]')


def spans(text, wanted):
    """Positions in `text` of the wanted (first, last) word groups, found in order."""
    plain, idx = [], []
    for i, ch in enumerate(text):
        if not _MARKS.match(ch):
            plain.append(ch); idx.append(i)
    plain = ''.join(plain)
    out, at = [], 0
    for w in wanted:
        first, last = w[0], w[-1]
        i = plain.find(first, at)
        assert i >= 0, ('start not found', first)
        j = plain.find(last, i + len(first) - len(last) if last == first else i + len(first))
        assert j >= 0, ('end not found', last)
        j += len(last)
        end = idx[j - 1] + 1
        while end < len(text) and _MARKS.match(text[end]):
            end += 1                      # the last letter's vowel marks stay with it
        out.append((idx[i], end))
        at = j
    return out


for n, wanted in PROPHET.items():
    h = hadith[n - 1]
    # hadith 16 and 27 keep their paragraphs; every other part is cut where it speaks
    new_parts = []
    for part in h['parts']:
        if part['k'] != 'matn':
            new_parts.append(part); continue
        t = part['t']
        try:
            sp = spans(t, wanted)
        except AssertionError:
            # a second paragraph (a variant, or another narrator) that holds none of these words
            # keeps the app's default « » split
            new_parts.append(part); continue
        segs, pos = [], 0
        for a_, b_ in sp:
            if a_ > pos: segs.append(['n', t[pos:a_]])
            segs.append(['p', t[a_:b_]]); pos = b_
        if pos < len(t): segs.append(['n', t[pos:]])
        assert ''.join(x[1] for x in segs) == t, n
        new_parts.append({'k': 'matn', 'segs': segs})
    assert any('segs' in x for x in new_parts), n
    h['parts'] = new_parts

# English translation, hadith 1-42
EN = ROOT / 'source_data/hadith/nawawi-en-nawawis40hadith.txt'
EN_URL = 'https://www.nawawis40hadith.com/nw/'
en_text = unicodedata.normalize('NFC', EN.read_text(encoding='utf-8')).strip('\n')
for block in en_text.split('\n\n#'):
    lines_en = block.lstrip('#').split('\n')
    num, title_en, rel = [x.strip() for x in lines_en[0].split(' | ')]
    parts = []
    for i, t in enumerate(lines_en[1:]):
        if t.startswith('It was related by'):
            k = 'src'
        elif i == 0 and '⟦' not in t and '"' not in t and t.rstrip().endswith(':'):
            k = 'narr'
        else:
            k = 'text'
        parts.append({'k': k, 't': t})
    h = hadith[int(num) - 1]
    assert h['n'] == int(num)
    h['en'] = {'title': title_en, 'rel': rel, 'parts': parts}
assert sum('en' in h for h in hadith) == 42

data = {
    'id': 'nawawi',
    'name': {'ar': 'الأربعون النووية', 'en': "An-Nawawi's Forty Hadith"},
    'author': {'ar': 'الإمام يحيى بن شرف النووي', 'en': 'Imam Yahya ibn Sharaf an-Nawawi'},
    # Introduction shown at the top of the section, as Suhail wrote it (Dec 15 2026).
    'intro': [
        {'head': {'ar': 'جمع قواعد الدين الكبرى', 'en': "Gathering the religion's great principles"},
         'text': {'ar': 'اختار أحاديث تعدّ ركائز في العقيدة، والفقه، والأخلاق، والزهد، والعمل (مثل النية، والحلال والحرام، والنصيحة، وحسن الخلق).',
                  'en': 'He chose hadith that are pillars of belief, law, character, renunciation and deeds (such as intention, the lawful and the unlawful, sincere counsel and good character).'}},
        {'head': {'ar': 'تسهيل الحفظ والانتفاع', 'en': 'Easy to memorise and benefit from'},
         'text': {'ar': 'حذف الأسانيد حتى يسهل حفظ المتون واستحضارها وتبليغها للناس.',
                  'en': 'He left out the chains of narrators so the texts are easy to memorise, recall and pass on to people.'}},
        {'head': {'ar': 'الاقتداء وتبليغ العلم', 'en': 'Following the scholars and spreading knowledge'},
         'text': {'ar': 'سار على نهج من سبقه من العلماء في جمع «الأربعينات»، مستنداً إلى الحث على تبليغ العلم وحفظه ونشره.',
                  'en': 'He followed the scholars before him who gathered collections of forty, drawing on the call to convey, preserve and spread knowledge.'}},
    ],
    'source': {'name': {'ar': 'تكوين الراسخين', 'en': 'Takwin Al-Rasikhin'}, 'url': URL},
    'translation': {'name': "Nawawi's Forty Hadith (nawawis40hadith.com)", 'by': 'Salaf.Com', 'url': EN_URL},
    'hadith': hadith,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
import sys  # noqa: E402
import vowel_books  # noqa: E402
if '--plain' in sys.argv:            # the text before the missing marks are added, for build_hadith_spoken.py
    OUT = pathlib.Path(sys.argv[-1])
else:
    vowel_books.apply('nawawi', data)
OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'{len(hadith)} hadith -> {OUT}')
for h in hadith:
    print(h['n'], h['title'], h.get('subtitle', ''), ' '.join(p['k'] for p in h['parts']))
