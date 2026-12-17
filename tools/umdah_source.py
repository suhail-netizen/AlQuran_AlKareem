#!/usr/bin/env python3
"""Make source_data/hadith/umdah-text.json, the text of العمدة في الأحكام (Umdat al-Ahkam).

Edition: «العمدة في الأحكام» by al-Hafiz Abd al-Ghani al-Maqdisi (d. 600 AH), متون طالب العلم,
edited by Dr Abd al-Muhsin al-Qasim (a-alqasim.com), 414 hadith. Suhail shared the printed PDF on
Dec 17 2026. That PDF draws its text with Type 3 fonts, so it holds no readable letters.
The same edition's text (same 414 numbers, same books and chapters, word for word in 359 hadith,
see umdah_red_from_pdf.py) is published by Hadithmv, whose stated aim is texts that can be
"searched, copied and shared by all":
  https://hadithmv.github.io/books-uc/HDT-umdathulAhkam.html
  data: https://raw.githubusercontent.com/hadithmv/hadithmv.github.io/main/js/json/HDT-umdathulAhkam.json
Columns: 0 number, 1 كتاب, 2 باب, 5 Arabic text with footnote marks ⁽n⁾ (6 Dhivehi, 8 footnotes: not used).

Changes made here, nothing else:
  - footnote marks ⁽n⁾ and zero-width non-joiners removed, NFC
  - «رَضِيَ اللَّهُ عَنْهُا» (a misplaced damma, 72 times) written «عَنْهَا»
  - the closing «* * * / تَمَّ بِحَمْدِ اللَّهِ» after hadith 414 left out
Run: python3 tools/umdah_source.py path/to/HDT-umdathulAhkam.json
"""
import json
import pathlib
import re
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'source_data/hadith/umdah-text.json'

rows = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
assert len(rows) == 414
FN = re.compile('⁽[⁰¹²³⁴⁵⁶⁷⁸⁹]+⁾')


def clean(s):
    s = unicodedata.normalize('NFC', FN.sub('', s).replace('\u200c', ''))
    return s.replace('عَنْهُا', 'عَنْهَا').strip()


out = []
for i, r in enumerate(rows, 1):
    assert int(r[0]) == i
    t = clean(r[5])
    if i == 414:
        t = re.sub(r'\n\* \* \*\nتَمَّ بِحَمْدِ اللَّهِ$', '', t)
    out.append({'n': i, 'kitab': clean(r[1]), 'bab': clean(r[2]), 'text': t})
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(len(out), '->', OUT.relative_to(ROOT))
