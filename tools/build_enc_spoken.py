#!/usr/bin/env python3
"""The text the computer voice reads for موسوعة الأحاديث (HadeethEnc), only for hadith whose vowels are nearly complete.

    python3 tools/build_enc_spoken.py

Reads source_data/hadith/hadeethenc/hadeeths-ar.json and writes source_data/hadith/enc-spoken.json: [{"n", "text", "fills"}],
the best vowelled first ("fills" = words completed). A word with a vowel missing is completed from the same word fully
vowelled elsewhere in our books, when that is (nearly) always read one way and agrees with the marks it has; a hadith
with a word that can't be completed so is left out, unless FIX gives it. The cards' own text is vowelled from the
same work by tools/vowel_enc_text.py (which calls main(ends=True) for the endings as they are before a stop is applied).
Stops and joins follow build_hadith_spoken.py.
"""
import collections
import json
import re

import build_hadith_spoken as s

M='\u064b-\u0652\u0670'; nfc=s.nfc
word=lambda w: f'[{M}]*'.join(w)+f'[{M}]*'
SAL=re.compile(f'(?<![\u0621-\u0652]){word("صلى")} {word("الله")} {word("عليه")} {word("وسلم")}(?![\u0621-\u064a])')
RAD=re.compile(f'(?<![\u0621-\u0652]){word("رضي")} {word("الله")} {word("عن")}(ه[{M}]*(?:م[{M}]*ا?[{M}]*|ن[{M}]*|ا[{M}]*)?)(?![\u0621-\u0652])')
WHO={'ه':'هُ','ها':'هَا','هما':'هُمَا','هم':'هُمْ','هن':'هُنَّ'}
def norm(t):
    t=nfc(re.sub('[\u200b-\u200f\u202a-\u202e\ufeff\u00ad\u06dd\ufdfd]','',t)).replace('\u00a0',' ').replace('ٱ','ا').replace('ـ','')
    t=re.sub(r'\s*\[[^\[\]]*[0-9٠-٩]+[^\[\]]*\]',' ',t); t=re.sub(r'[\[\]]','',t)
    t=re.sub('ا([\u064b\u064e])(?=$|[^\u0621-\u0652])',lambda m:('\u064bا' if m[1]=='\u064b' else '\u064eا'),t)   # لاَ -> لَا
    t=re.sub('ل([\u0651]?)اَ',lambda m:'ل'+m[1]+'\u064eا',t); t=re.sub('ل([\u0651]?)اً',lambda m:'ل'+m[1]+'\u064bا',t)
    t=re.sub('([\u0621-\u064a])اَ',lambda m:m[1]+'\u064eا',t)
    t=re.sub(f'(?<![\u0621-\u0652])([وف][{M}]*|[بل]ِ|لَ|[ف]َ?)?(اَ?)(?:لل[{M}]*َ?ه)([\u064e-\u0650]?)(?=$|[^\u0621-\u0652])',lambda m:(m[1] or '')+'اللَّه'+(m[3] or ''),t)
    t=re.sub('(?<![\u0621-\u0652])([وف]\u064e)?لِلَ?ّ?هِ(?![\u0621-\u0652])',lambda m:(m[1] or '')+'لِلَّهِ',t)
    t=t.replace('اللهُمَّ','اللَّهُمَّ').replace('ﷺ',' صلى الله عليه وسلم ')
    t=re.sub(f'(?<![\u0621-\u0652])(و[{M}]*) (?={word("سلم")}(?![\u0621-\u0652]))','\\1',t)   # و سلم
    t=re.sub(f'(?<![\u0621-\u0652]){word("صلى")} {word("الله")} {word("وسلم")}(?![\u0621-\u0652])','ﷺ',t)      # عليه left out
    t=SAL.sub('ﷺ',t); t=RAD.sub(lambda m:'رَضِيَ اللَّهُ عَن\u0652'+WHO[re.sub(f'[{M}]','',m[1])],t)
    t=re.sub('إ(?![\u064d\u0650\u0651])','إِ',t)
    t=re.sub('(?<![\u0621-\u0652])([وفبلك]\u064e?\u0650?)\\s+(?=[﴿{(«])',r'\1',t)
    t=re.sub('(?<![\u0621-\u0652])((?:[وف]\u064e)?(?:[بك][\u064e\u0650])?ا)ل(?=آ|[\u0621-\u064a][\u064b-\u0650\u0652](?!\u0651))',r'\1لْ',t)   # الجَنَّةِ
    for who,m1 in ((f'{word("النبي")}(?= ﷺ)','النَّبِيّ'),(f'{word("رسول")}(?= {word("الله")} ﷺ)','رَسُول')):
        for before,v in ((f'{word("عن")}|{word("إلى")}|{word("على")}|{word("مع")}|{word("عند")}','\u0650'),(f'و?[{M}]*{word("أن")}|{word("يا")}|{word("سمعت")}|{word("رأيت")}','\u064e'),(f'[وف]?[{M}]*{word("قال")}|{word("كان")}|{word("نهى")}','\u064f')):
            t=re.sub(f'(?<![\u0621-\u0652])({before}) {who}',lambda m:m[1]+' '+nfc(m1+v),t)
    t=re.sub('(?<![\u0621-\u0652])(و?َ?ع\u064e?ن)(?![\u0621-\u0652])',lambda m:('وَ' if m[1][0]=='و' else '')+'عَنْ',t)
    t=re.sub('(?<![\u0621-\u0652])عز وجل\u064e?\u0651?(?![\u0621-\u0652])','عَزَّ وَجَلَّ',t)
    t=re.sub(f'(?<![\u0621-\u0652])({word("رسول")}|{word("عبد")}|{word("سبيل")}) اللَّه(?![\u0621-\u0652])',r'\1 اللَّهِ',t)
    t=re.sub(f'(?<![\u0621-\u0652]){word("أبي")} (?={word("بن")}(?![\u0621-\u0652])|{word("ابن")} {word("سلول")})',lambda m:m[0] if 'أُ' in m[0] else 'أُبَيِّ ',t)
    for a,b in (('عن عائشة','عَنْ عَائِشَةَ'),('عن أنس بن مالك','عَنْ أَنَسِ بْنِ مَالِكٍ'),('عن جابر بن عبد','عَنْ جَابِرِ بْنِ عَبْدِ'),('عن أبي موسى','عَنْ أَبِي مُوسَى'),('عن أم سلمة','عَنْ أُمِّ سَلَمَةَ'),('عن أبي ذر','عَنْ أَبِي ذَرٍّ'),('عن ابن عمر','عَنِ ابْنِ عُمَرَ'),('عن ابن مسعود','عَنِ ابْنِ مَسْعُودٍ'),('عن ابن عباس','عَنِ ابْنِ عَبَّاسٍ'),('رحمه الله','رَحِمَهُ اللَّهُ')):
        t=re.sub('(?<![\u0621-\u0652])'+' '.join(map(word,a.split()))+'(?![\u0621-\u0652])',nfc(b),t)
    t=t.replace(nfc('إِلَاّ'),nfc('إِلَّا')).replace('لَاّ','لَّا')
    return re.sub(r'\s+',' ',nfc(t)).strip()
def letters(w): return [(m[1],m[2]) for m in re.finditer(f'([\u0621-\u064a])([{M}]*)',w)]
def gaps(w,end=False):
    if bare(w).endswith('عمرو') and re.search('عَمْر[\u064b-\u0650]و$',w): return []
    L=letters(w); g=[]
    for i,(c,v) in enumerate(L):
        if v or c in 'اىآ': continue
        n=L[i+1] if i+1<len(L) else None
        if c in 'وي' and i>0: 
            p=L[i-1][1]
            if ('\u064f' in p and c=='و') or ('\u0650' in p and c=='ي'): continue
        if n and n[0] in 'اى' and not n[1]: continue
        if n and c=='ل' and ('\u0651' in n[1] or 0): continue          # assimilated article
        if n is None and end: continue
        g.append(i)
    return g
bare=lambda w: re.sub(f'[{M}]','',w)

FIX = {
    '58240': [('يُبْدِ لْنَا', 'يُبْدِ لَنَا')], '65872': [('جَاؤٌوا', 'جَاؤُوا')], '66050': [('جَامَعْتْنا', 'جَامَعَتْنَا')],
    '66336': [('فَتَمْلَآَنِهَا', 'فَتَمْلَآنِهَا')], '65772': [('اللَّهُمَّ أْجُرْنِي', 'اللَّهُمَّ اؤْجُرْنِي')], '66197': [('مِنَّي', 'مِنِّي')],
    '65105': [('عُثْمَانَ بْنَ', 'عُثْمَانَ بْنِ'), ('خِنْزَِبٌ', 'خِنْزَبٌ')], '5438': [('وَإِلَمْ', 'وَإِنْ لَمْ')],
}          # {id: [(as in the source once normalised, as spoken)]}
WHOLE = {     # {id: text}: written out by hand, where the source repeats itself or drops words
    '4238': 'عَنْ عُمَرَ بْنِ الْخَطَّابِ رَضِيَ اللَّهُ عَنْهُ مَرْفُوعَا: لَمَّا كَانَ يَوْمُ خَيْبَرَ أَقْبَلَ نَفَرٌ مِنْ أَصْحَابِ النَّبِيِّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ فَقَالُوا: فُلَانٌ شَهِيدٌ وَفُلَانٌ شَهِيدْ. حَتَّى مَرُّوا عَلَى رَجُلٍ فَقَالُوا: فُلَانٌ شَهِيدْ. فَقَالَ النَّبِيُّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمْ: كَلَّا، إِنِّي رَأَيْتُهُ فِي النَّارِ فِي بُرْدَةٍ غَلَّهَا أَوْ عَبَاءَهْ.',
    '11202': 'عَنْ أَبِي عَزَّةَ الْهُذَلِيِّ رَضِيَ اللَّهُ عَنْهُ قَالَ قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمْ: إِذَا أَرَادَ اللَّهُ قَبْضَ عَبْدٍ بِأَرْضٍ جَعَلَ لَهُ بِهَا حَاجَهْ.',
}
WORDS = {     # {id: [(as completed, as spoken)]}: slips in the source's marks
    '64653': [('إِنّ قَوْمًا', 'إِنَّ قَوْمًا')], '58084': [('سِتّ سِنِينَ', 'سِتِّ سِنِينَ')], '5335': [('الْمُزَنِيّ', 'الْمُزَنِيِّ')],
    '64693': [('بَدَوِيّ', 'بَدَوِيٍّ')], '10014': [('نَعُدّ', 'نَعُدُّ')], '64600': [('فاعٍتَصَمَ', 'فَاعْتَصَمَ')], '3022': [('كَدَاٍء', 'كَدَاء')],
    '8404': [('اسْتٌطْلِقَ', 'اسْتُطْلِقَ')], '6216': [('إِليّ', 'إِلَيَّ')], '6010': [('إِنّكَ', 'إِنَّكَ')], '64660': [('يَقْرَبَنّ', 'يَقْرَبَنَّ')],
    '3537': [('أّعْتَمَ', 'أَعْتَمَ')], '4522': [('جُنٌب', 'جُنُب')], '4300': [('شُعّيْب', 'شُعَيْب')], '65994': [('قَاَل', 'قَال')],
}
DICT = []     # words completed from our own books
ADDED = {}    # after main(): {id: the words whose vowels were completed}, for the reviewers
SKIP = {'5832'}  # hadith left out after reading them (4820 and 65784 run about 15 minutes: recorded in parts, then joined)


def punct(t):
    t = t.replace('{', ' ﴿').replace('}', '﴾ ')
    t = re.sub(r'»\s*(?=[\u0621-\u064a])', '»، ', t)
    t = re.sub(r'[-–—]', ' ، ', t).replace(',', '،').replace(';', '؛').replace('?', '؟')
    t = re.sub(r'\.\.+|…|[*@1\uf020/]', ' ', t)
    t = re.sub(r'([،؛:.؟!«(])(?:\s*،)+', r'\1', re.sub(r'\s+', ' ', t))
    return re.sub(r'([؟!.:؛])\s*،', r'\1', re.sub(r'\s+(?=[،؛:.؟!»)﴾])', '', t)).strip(' ،')


def solid(t):
    return re.sub('صلىالله(?:عليه)?وسلم', 'ﷺ', s.skeleton(t).replace(' ', '')).replace('ﷺ', s.skeleton('صلى الله عليه وسلّم').replace('ﷺ', 'صلىاللهعليهوسلم'))


def source():
    d = json.loads((s.ROOT / 'source_data/hadith/hadeethenc/hadeeths-ar.json').read_text(encoding='utf-8'))
    return [{'id': i, 'h': d[i]['hadeeth'].replace('\r\n', '\n').replace('\r', '\n').strip()} for i in sorted(d, key=int)]


def main(ends=False):
    """Writes enc-spoken.json. With ends=True writes nothing and returns {id: text} with every ending vowel kept."""
    d = source()
    T = {h['id']: norm(h['h']) for h in d}
    V = collections.defaultdict(collections.Counter)                    # every fully vowelled word of our books
    src = list(T.values()) + [h['text'] for b in ('umdah', 'bulugh') for h in json.loads((s.ROOT / f'source_data/hadith/{b}-spoken.json').read_text(encoding='utf-8'))]
    for t in src:
        for w in re.findall(f'[\u0621-\u064a{M}]+(?!\\s*[،.؛:؟!])(?![{M}\u0621-\u064a])', t):
            if len(bare(w)) > 1 and not gaps(w):
                V[bare(w)][w] += 1

    def fits(w, c):
        a, b = letters(w), letters(c)
        return len(a) == len(b) and all(not v or set(v) <= set(x) for (_, v), (_, x) in zip(a, b))

    def fill(w, end):
        c = collections.Counter()
        for x, n in V[bare(w)].items():
            if fits(w, x):
                c[re.sub('[\u064b-\u0650\u0652]$', '', x) if end else x] += n
        if not c:
            return None
        x, n = c.most_common(1)[0]
        return x if n >= .97 * c.total() and c.total() >= 2 else None

    f = s.ROOT / 'source_data/hadith/enc-corrections.json'
    FIXED = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    out, left, joined = [], {}, {}
    f = s.ROOT / 'source_data/hadith/enc-vowels.json'
    VOW = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    for h in d:
        i = h['id']
        if i in SKIP:
            continue
        t = T[i]
        for a, b in FIX.get(i, []):
            if s.nfc(a) not in t:
                raise SystemExit(f'{i}: not found: {a}')
            t = t.replace(s.nfc(a), s.nfc(b))
        t, n, bad, miss, typo = punct(t), 0, [], [], False

        def f(m):
            nonlocal n, typo
            w, end = m[0], bool(re.match(r'\s*[»)﴾"]*\s*(?:[،.؛:؟!]|$)', t[m.end():]))
            if gaps(w, end):
                n += 1
                r = (ends and fill(w, False)) or fill(w, end)
                if r:
                    DICT.append((i, w, r, end))
                if not r:
                    bad.append(w)
                    r = VOW.get(i, {}).get(str(len(bad)))
                    if not r:
                        miss.append(w)
                        return f'⟦{len(bad)}⟧{w}'
                    typo = typo or bare(r) != bare(w)              # a slip in the source's letters put right
                    if end and not ends:
                        r = re.sub('[\u064b-\u0650\u0652]$', '', r)
                ADDED.setdefault(i, []).append(r)
                w = r
            if end and not ends and re.search('[\u0621-\u064a]$', w) and not re.search('[اىويآة]$', w):
                w += '\u0652'
            return w
        x = re.sub(f'[\u0621-\u064a{M}]+', f, t)
        if ends:
            joined[i] = x
            continue
        if miss:
            left[i] = (bad, x)
            continue
        x = re.sub(r'\s*[0-9]+\s*', '، ', x)
        x = re.sub('(?<![\u0621-\u0652])و\u0652?[\\s:﴿«("]+(?=[\u0621-\u064a])', 'وَ', x)
        for a, b in (('ص', 'صَادْ'), ('ق', 'قَافْ'), ('ن', 'نُونْ')):             # names of suras
            x, k = re.subn(f'(?<![\u0621-\u0652]){a}\u0652?(?![\u0621-\u0652])', b, x)
            typo = typo or k > 0
        for a, b in WORDS.get(i, []):
            assert a in x, (i, a)
            x = x.replace(a, b)
        x = re.sub('(?<![\u0621-\u0652])((?:[وف]\u064e)?(?:[بك][\u064e\u0650])?ا)ل\u0652?([ثدذرزسشصضطظن])([\u064b-\u0650])(?!\u0651)', '\\1ل\\2\\3\u0651', x)
        x = x.replace('الذِّي', 'الَّذِي')
        x = re.sub('([\u0621-\u064a])\u0651(?=ا)', '\\1\u064e\u0651', x)   # النّاس
        x = re.sub('(?<![\u0621-\u0652])([بل]\u0650|[وف]\u064e)[\\s:﴿«("]+(?=[\u0621-\u064a])', '\\1', x)
        text = re.sub(r'([؟!.:؛،])[،؛:.]+', r'\1', re.sub(r'([\u064b-\u0652])\1+', r'\1', s.spoken(0, x, {})))
        assert solid(text) == solid(punct(T[i])) or i in FIX or typo, (i, s.skeleton(text), s.skeleton(T[i]))
        for prev, w, new in FIXED.get(i, []):                          # second look at the completed words
            pat = f'(?<![\u0621-\u0652]){re.escape(w)}(?![\u0621-\u0652])'
            hits = [m for m in re.finditer(pat, text)]
            near = [m for m in hits if prev and text[:m.start()].rstrip(' ،:.؛؟!').endswith(prev.rstrip('،:.؛؟!'))] or (hits if len(hits) == 1 or prev == 'ﷺ' else [])
            if near:
                text = text[:near[0].start()] + new + text[near[0].end():]
            else:
                print('correction not applied', i, prev, w, new)
        text = WHOLE.get(i, text)
        out.append({'n': int(i), 'text': text, 'fills': n})
    if ends:
        return joined
    out.sort(key=lambda h: (h['fills'] / len(h['text'].split()), h['n']))
    (s.SPOKEN if hasattr(s, 'SPOKEN') else s.ROOT / 'source_data/hadith').joinpath('enc-spoken.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(out), 'hadith,', sum(len(h['text'].split()) for h in out), 'words;', len(left), 'left out')
    return left


if __name__ == '__main__':
    main()
