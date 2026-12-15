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
The words are never changed here, only split into hadiths and paragraphs.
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
    'hadith': hadith,
}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'{len(hadith)} hadith -> {OUT.relative_to(ROOT)}')
for h in hadith:
    print(h['n'], h['title'], h.get('subtitle', ''), ' '.join(p['k'] for p in h['parts']))
