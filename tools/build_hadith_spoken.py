#!/usr/bin/env python3
"""The text the computer voice reads for An-Nawawi's Forty (the Listen button in the Hadith app).

    python3 tools/build_hadith_spoken.py

Reads launcher/hadith/data/nawawi.json and writes source_data/hadith/nawawi-spoken.json:
[{"n", "text", "changes": [...]}]. The text shown in the app is not touched. A voice needs every
vowel, but the source leaves some off («كُنْت») and has a few typos, so the spoken text:
  - writes ﷺ and (رضي الله عنه) out in full, and drops quotation marks and brackets;
  - joins a word ending in sukun to a following hamzat wasl (عَنْ النَّبِيِّ -> عَنِ النَّبِيِّ);
  - stops the way a reader does (الوقف): before a punctuation mark the last vowel becomes sukun, tanween
    fath becomes a long a with no n (طَيِّبًا -> طَيِّبَا), and ة becomes هْ (Suhail, Dec 28 2026);
  - completes the endings and corrects the typos listed in FIX, hadith by hadith.
Only the hadith text is read, not the note on who reported it. The consonants must stay the source's,
apart from LETTERS; the script stops if anything else differs. A scholar reviews the result.
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'launcher/hadith/data/nawawi.json'
OUT = ROOT / 'source_data/hadith/nawawi-spoken.json'

nfc = lambda s: unicodedata.normalize('NFC', s)
MARKS = '\u064b-\u0652\u0670'
SALLA = 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ'
RADI = 'رَضِيَ اللَّهُ عَنْهُ'

# Endings and typos: {hadith: [(as in the source, as spoken)]}. Every pair must be found.
FIX = {
    1: [('سَمِعْت ', 'سَمِعْتُ ')],
    2: [('فَخْذَيْهِ', 'فَخِذَيْهِ'), ('ﷺ الإِسْلامُ', 'ﷺ: الإِسْلامُ'), ('اسْتَطَعْت ', 'اسْتَطَعْتَ '), ('صَدَقْت.', 'صَدَقْتَ.'), ('السّائِلُ؟.', 'السّائِلُ؟'), ('قَلَتْ:', 'قُلْتُ:')],
    3: [('سَمِعْت ', 'سَمِعْتُ ')],
    5: [('قالَ: رَسُولُ', 'قالَ رَسُولُ')],
    6: [('سَمِعْت ', 'سَمِعْتُ '), ('فَقْد ', 'فَقَدْ '), ('أَلّا وَإِنَّ', 'أَلا وَإِنَّ')],
    8: [('أُمِرْت ', 'أُمِرْتُ ')],
    9: [('سَمِعْت ', 'سَمِعْتُ ')],
    11: [('حَفِظْت ', 'حَفِظْتُ ')],
    14: [('يشهد أن لا إله إلا الله، وأني رسول الله',
          'يَشْهَدُ أَنْ لا إلَهَ إلّا اللَّهُ، وَأَنِّي رَسُولُ اللَّهِ')],
    10: [('رَزَقْناكُمْ«ثُمَّ', 'رَزَقْناكُمْ«، ثُمَّ')],
    16: [('ﷺ أَوْصِنِي', 'ﷺ: أَوْصِنِي'), ('أَنْ رَجُلًا', 'أَنَّ رَجُلًا')],
    18: [('كُنْت،', 'كُنْتَ،')],
    19: [('كُنْت خَلْفَ', 'كُنْتُ خَلْفَ'), ('يا غُلامِ!', 'يا غُلامُ!'), ('سَأَلْت ', 'سَأَلْتَ '),
         ('اسْتَعَنْت ', 'اسْتَعَنْتَ '), ('أمامك', 'أَمامَكَ'), ('وَأَنْ الفَرَجَ', 'وَأَنَّ الفَرَجَ')],
    20: [('عَنْ ابْنِ مَسْعُودٍ', 'عَنْ أَبِي مَسْعُودٍ'), ('شِئْت', 'شِئْتَ')],
    21: [('قُلْت:', 'قُلْتُ:'), ('آمَنْت ', 'آمَنْتُ ')],
    22: [('أَرَأَيْت ', 'أَرَأَيْتَ '), ('صَلَّيْت ', 'صَلَّيْتُ '), ('وَصُمْت ', 'وَصُمْتُ '),
         ('وَأَحْلَلْت ', 'وَأَحْلَلْتُ '), ('وَحَرَّمْت ', 'وَحَرَّمْتُ ')],
    24: [('حَرَّمْت ', 'حَرَّمْتُ '), ('وَجَعَلْته ', 'وَجَعَلْتُهُ '), ('هَدَيْته', 'هَدَيْتُهُ'),
         ('أَطْعَمْته', 'أَطْعَمْتُهُ'), ('كَسَوْته', 'كَسَوْتُهُ'), ('فَأَعْطَيْت ', 'فَأَعْطَيْتُ '),
         ('مَسْأَلَته', 'مَسْأَلَتَهُ'), ('يَلُومَن ', 'يَلُومَنَّ ')],
    25: [('ﷺ يا رَسُولَ', 'ﷺ: يا رَسُولَ')],
    27: [('وَكَرِهْت ', 'وَكَرِهْتَ '), ('أَتَيْت ', 'أَتَيْتُ '), ('قُلْت:', 'قُلْتُ:'),
         ('استفت قلبك', 'اسْتَفْتِ قَلْبَكَ')],
    28: [('المَهْدِيينَ', 'المَهْدِيِّينَ')],
    29: [('قُلْت يا', 'قُلْتُ يا'), ('قُلْت:', 'قُلْتُ:'), ('سَأَلْت ', 'سَأَلْتَ '),
         ('وَيُباعِدْنِي', 'وَيُباعِدُنِي')],
    30: [('جُرْثُومِ بن ', 'جُرْثُومِ بْنِ '), ('قال:', 'قالَ:')],
    31: [('السّاعِدِيّ ', 'السّاعِدِيِّ '), ('يُحِبُّك ', 'يُحِبَّكَ ')],
    32: [('الخُدْرِيّ ', 'الخُدْرِيِّ ')],
    34: [('الخُدْرِيّ ', 'الخُدْرِيِّ '), ('سَمِعْت ', 'سَمِعْتُ ')],
    36: [('مُسْلِما ', 'مُسْلِمًا '), ('أَبَطْأَ', 'أَبْطَأَ')],
    38: [('هُرَيْرَة ', 'هُرَيْرَةَ '), ('رَسُول ', 'رَسُولُ '), ('فَقْد ', 'فَقَدْ '),
         ('آذَنْتهُ', 'آذَنْتُهُ'), ('كُنْت ', 'كُنْتُ ')],
    40: [('عَنْ ابْن ', 'عَنْ ابْنِ ')],
    42: [('سَمِعْت ', 'سَمِعْتُ '), ('دَعَوْتنِي', 'دَعَوْتَنِي'), ('وَرَجَوْتنِي', 'وَرَجَوْتَنِي'),
         ('اسْتَغْفَرْتنِي', 'اسْتَغْفَرْتَنِي'), ('أتَيْتنِي', 'أَتَيْتَنِي'), ('لَقِيتنِي', 'لَقِيتَنِي')],
    43: [('اللهِ ﷺ قالَ:', 'اللَّهِ ﷺ:'), ('أَبْقَتَ ', 'أَبْقَتْ ')],
    44: [('عَنْهُا', 'عَنْها')],
    45: [('عَلَيْهِم الشُحُومَ', 'عَلَيْهِمْ الشُّحُومَ')],
    46: [('حَرام', 'حَرامٌ')],
    49: [('عن النبي', 'عَنْ النَّبِيِّ'), ('أَنَّكُمْْ', 'أَنَّكُمْ'), ('يَرْزَقُ ', 'يَرْزُقُ ')],
    50: [('رجلٌ', 'رَجُلٌ')],
}
# The only consonant changes: the name in hadith 20 and the repeated «قال» in hadith 43.
LETTERS = {20: ('ابن مسعود', 'أبي مسعود'), 43: ('ﷺ قال', 'ﷺ')}


def pausal(w):
    """The word as it is read when the reader stops on it."""
    if re.search('ة[\u064b-\u0652]*$', w):
        return re.sub('ة[\u064b-\u0652]*$', 'هْ', w)
    if re.search('[اى]$', w) and '\u064b' in w[-3:]:                        # tanween fath: a long a, no n
        return w[:-3] + w[-3:].replace('\u064b', '\u064e')
    return re.sub('[\u064b-\u0650\u0652]+(\u0651?)$', '\\1\u0652', w)


def stops(t):
    # «قالَ: قالَ», «وَقِيلَ: أَبِي» and «أَوْ: تَمْلَأُ» are read on without a stop.
    t = re.sub(nfc('(قالَ|وَقِيلَ|أَوْ|قالَتْ):(?= (?:قالَ|أَبِي|تَمْلَأُ|سَمِعْتُ|قُلْتُ|أَخَذَ|حَدَّثَنا|وَعَظَنا|كُنْتُ|جاءَ|أَتَيْتُ|أَتَى))'), r'\1', t)
    return re.sub(f'([\u0621-\u064a{MARKS}]+)(?=[،؛:.؟!])', lambda m: pausal(m.group(1)), t)


def skeleton(t):
    """The consonants alone, with the honorifics left out."""
    t = re.sub(f'[{MARKS}\u0640]', '', nfc(t))
    t = t.replace('صلى الله عليه وسلم', 'ﷺ').replace('ة', 'ه')
    return re.sub(r'[^\u0621-\u064aﷺ]+', ' ', t).strip()


def wasl(m):
    """A word ending in sukun before a hamzat wasl takes the joining vowel."""
    w = m.group(1)
    bare = re.sub(f'[{MARKS}]', '', w)
    if bare == 'من' and w.startswith('مِ') and re.match('ال', m.group(3)):
        v = 'َ'
    elif re.search('[هك]م$', bare):
        v = 'ُ'
    else:
        v = 'ِ'
    return w + v + m.group(2)


def spoken(n, source):
    t = source
    for a, b in FIX.get(n, []):
        a, b = nfc(a), nfc(b)
        if a not in t:
            raise SystemExit(f'hadith {n}: not found: {a}')
        t = t.replace(a, b)
    t = re.sub(r'ﷺ\s*(?=«)', 'ﷺ: ', t)                                       # a pause before his words
    t = t.replace('(رضي الله عنه)', nfc(RADI)).replace('ﷺ', nfc(SALLA) + ' ')
    t = re.sub('إ(?!\u0650)', 'إِ', t)
    t = t.replace(nfc('فَواللَّهِ'), nfc('فَوَاللَّهِ')).replace(nfc('فَواَللَّهِ'), nfc('فَوَاللَّهِ'))
    t = re.sub('ك(?=[^\u0621-\u0652\u0670]|$)', 'كَ', t)                       # every bare ك here is «كَ»
    t = re.sub(r'ا\u064e(?=لل)', 'ا', t)                                     # بِاَللَّهِ
    t = re.sub('(?<![\u0621-\u0652])و(?=ا)', 'وَ', t)                          # والصَّلاةُ
    t = re.sub(r'[«»﴿﴾"\[\]()]', ' ', t)
    t = re.sub(r'\s-|-\s|-(?=:)', '، ', t)
    t = re.sub(r'\s+([،؛:.؟!])', r'\1', t)
    t = re.sub(r'([؟!])[؟!.]+', r'\1', t)
    t = re.sub(r'،+\s*([،؛:.])', r'\1', t)
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(f'([\u0621-\u064a][\u0621-\u0652\u0670]*)\u0652(\\s+)(?=(ا[\u0621-\u064a]+))', wasl, t)
    return nfc(stops(nfc(t if re.search('[.؟!]$', t) else t + '.')))


def main():
    out = []
    for h in json.loads(SRC.read_text(encoding='utf-8'))['hadith']:
        n = h['n']
        # A second narration («وَفِي رِوايَةٍ …») is read after a full stop.
        src = '. '.join((p.get('t') or ''.join(s[1] for s in p['segs'])).rstrip(' .') for p in h['parts'] if p['k'] == 'matn')
        text = spoken(n, nfc(src))
        want = skeleton(src)
        if n in LETTERS:
            want = want.replace(*LETTERS[n])
        if skeleton(text) != want:
            raise SystemExit(f'hadith {n}: consonants differ\n{want}\n{skeleton(text)}')
        bare = [w for w in re.findall(f'[\u0621-\u064a{MARKS}]+', text)
                if re.search('[^اىويآ]$', w) and re.search('[\u0621-\u064a]$', w)]
        if bare:
            raise SystemExit(f'hadith {n}: words without an ending vowel: {bare}')
        out.append({'n': n, 'text': text, 'changes': [[a.strip(), b.strip()] for a, b in FIX.get(n, [])]})
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(out)} hadith, {sum(len(h["text"].split()) for h in out)} words -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
