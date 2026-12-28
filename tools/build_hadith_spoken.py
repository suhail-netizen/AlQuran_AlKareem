#!/usr/bin/env python3
"""The text the computer voice reads for a section of the Hadith app (the Listen button).

    python3 tools/build_hadith_spoken.py [nawawi | umdah]        both when none is named

Reads launcher/hadith/data/<section>.json and writes source_data/hadith/<section>-spoken.json:
[{"n", "text", "changes": [...]}]. The text shown in the app is not touched. A voice needs every
vowel, but the source leaves some off («كُنْت») and has a few typos, so the spoken text:
  - writes ﷺ and (رضي الله عنه) out in full, and drops quotation marks and brackets;
  - joins a word ending in sukun to a following hamzat wasl (عَنْ النَّبِيِّ -> عَنِ النَّبِيِّ);
  - stops the way a reader does (الوقف): before a punctuation mark the last vowel becomes sukun, tanween
    fath becomes a long a with no n (طَيِّبًا -> طَيِّبَا), and ة becomes هْ (Suhail, Dec 28 2026);
  - completes the endings and corrects the typos listed in FIX, hadith by hadith.
Only the hadith text is read, not the note on who reported it or on a word's meaning. The consonants must stay the source's,
apart from LETTERS; the script stops if anything else differs. A scholar reviews the result.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

nfc = lambda s: unicodedata.normalize('NFC', s)
MARKS = '\u064b-\u0652\u0670'
SALLA = 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ'
RADI = 'رَضِيَ اللَّهُ عَنْهُ'

# Endings and typos: {hadith: [(as in the source, as spoken)]}. Every pair must be found.
NAWAWI = {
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
UMDAH = {
    137: [('﴿الم *', '﴿أَلِفْ لَامْ مِيمْ،')],
    192: [('عليه السلام', 'عَلَيْهِ السَّلَامُ')],
    354: [('عليهما السلام', 'عَلَيْهِمَا السَّلَامُ')],
}
# The only consonant changes: in An-Nawawi's Forty the name in hadith 20 and the repeated «قال» in hadith 43;
# in عمدة الأحكام the letters that open سورة السجدة.
SECTIONS = {
    'nawawi': (NAWAWI, {20: ('ابن مسعود', 'أبي مسعود'), 43: ('ﷺ قال', 'ﷺ')}),
    'umdah': (UMDAH, {137: ('الم', 'ألف لام ميم')}),
}


def pausal(w):
    """The word as it is read when the reader stops on it."""
    if re.search('ة[\u064b-\u0652]*$', w):
        return re.sub('ة[\u064b-\u0652]*$', 'هْ', w)
    if re.search('[اى]$', w) and '\u064b' in w[-3:]:                        # tanween fath: a long a, no n
        return w[:-3] + w[-3:].replace('\u064b', '\u064e')
    if w.endswith('ء\u064b'):                                                # مَاءً -> مَاءَا
        return w[:-1] + '\u064eا'
    return re.sub('[\u064b-\u0650\u0652]+(\u0651?)$', '\\1\u0652', w)


def stops(t):
    # «قالَ: قالَ», «وَقِيلَ: أَبِي» and «أَوْ: تَمْلَأُ» are read on without a stop.
    t = re.sub(nfc('(قالَ|وَقِيلَ|أَوْ|قالَتْ):(?= (?:قالَ|أَبِي|تَمْلَأُ|سَمِعْتُ|قُلْتُ|أَخَذَ|حَدَّثَنا|وَعَظَنا|كُنْتُ|جاءَ|أَتَيْتُ|أَتَى))'), r'\1', t)
    # عمدة الأحكام writes «قَالَ» with the alif's vowel, and opens the report's quotation after it.
    t = re.sub(nfc('(قَالَ|قَالَتْ|قَالُوا):(?= (?:قَالَ|قَالَتْ|سَمِعْتُ|قُلْتُ|كُنْتُ|كُنَّا|رَأَيْتُ|سَأَلْتُ|شَهِدْتُ|صَلَّيْتُ|دَخَلْتُ|أَتَيْتُ|جَاءَ|حَدَّثَنِي)(?![\u0621-\u0652]))'), r'\1', t)
    return re.sub(f'([\u0621-\u064a{MARKS}]+)(?=[،؛:.؟!])', lambda m: pausal(m.group(1)), t)


def skeleton(t):
    """The consonants alone, with the honorifics left out."""
    t = re.sub(f'[{MARKS}\u0640]', '', nfc(t))
    t = t.replace('صلى الله عليه وسلم', 'ﷺ').replace('ة', 'ه')
    t = re.sub(r'[^\u0621-\u064aﷺ]+', ' ', t).strip()
    t = re.sub('ءا(?= |$)', 'ء', t)                                          # the long a of a stop on مَاءً
    return re.sub('(?<= )([بو]) (?=[\u0621-\u064a])', r'\1', t)                # بِـ ﴿الحَمْدُ﴾ is read as one word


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


def spoken(n, source, fix):
    t = source
    for a, b in fix.get(n, []):
        a, b = nfc(a), nfc(b)
        if a not in t:
            raise SystemExit(f'hadith {n}: not found: {a}')
        t = t.replace(a, b)
    t = re.sub('([اى])\u064b', '\u064b\\1', t)                                 # ثَلَاثاً -> ثَلَاثًا
    t = re.sub('عز وجل(?![\u0621-\u0652])', nfc('عَزَّ وَجَلَّ'), t)
    t = re.sub('(عَنْهُم)(?![\u0621-\u0652])', '\\1\u0652', t)
    t = re.sub('(?<![\u0621-\u0652])([بو][\u064e\u0650])\u0640?\\s+﴿', r'\1', t).replace('…', '، ')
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


def build(section):
    fix, letters = SECTIONS[section]
    out_file = ROOT / f'source_data/hadith/{section}-spoken.json'
    out = []
    for h in json.loads((ROOT / f'launcher/hadith/data/{section}.json').read_text(encoding='utf-8'))['hadith']:
        n = h['n']
        # A second narration («وَفِي رِوايَةٍ …») is read after a full stop.
        # A paragraph the source breaks in mid-sentence (عمدة الأحكام) is read on.
        src = ''
        for p in h['parts']:
            if p['k'] == 'matn':
                t = (p.get('t') or ''.join(s[1] for s in p['segs'])).strip()
                if section == 'umdah':
                    src += (' ' if src else '') + t
                else:
                    src += ('. ' if src else '') + t.rstrip(' .')
            elif section == 'umdah':
                break                                          # what follows a word's meaning belongs to it
        text = spoken(n, nfc(src), fix)
        want = skeleton(src)
        if n in letters:
            want = want.replace(*letters[n])
        if skeleton(text) != want:
            raise SystemExit(f'hadith {n}: consonants differ\n{want}\n{skeleton(text)}')
        bare = [w for w in re.findall(f'[\u0621-\u064a{MARKS}]+', text)
                if re.search('[^اىويآ]$', w) and re.search('[\u0621-\u064a]$', w)]
        if bare:
            raise SystemExit(f'hadith {n}: words without an ending vowel: {bare}')
        out.append({'n': n, 'text': text, 'changes': [[a.strip(), b.strip()] for a, b in fix.get(n, [])]})
    out_file.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(out)} hadith, {sum(len(h["text"].split()) for h in out)} words -> {out_file.relative_to(ROOT)}')


if __name__ == '__main__':
    for s in sys.argv[1:] or SECTIONS:
        build(s)
