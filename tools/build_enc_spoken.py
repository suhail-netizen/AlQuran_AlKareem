#!/usr/bin/env python3
"""The text the computer voice reads for موسوعة الأحاديث (HadeethEnc), only for hadith whose vowels are nearly complete.

    python3 tools/build_enc_spoken.py

Reads launcher/hadith/data/enc/core-ar.json and writes source_data/hadith/enc-spoken.json: [{"n", "text", "fills"}],
the best vowelled first ("fills" = words completed). A word with a vowel missing is completed from the same word fully
vowelled elsewhere in our books, when that is (nearly) always read one way and agrees with the marks it has; a hadith
with a word that can't be completed so is left out, unless FIX gives it. The text shown in the app is not touched.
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
SKIP = set()  # hadith left out after reading them


def punct(t):
    t = t.replace('{', ' ﴿').replace('}', '﴾ ')
    t = re.sub(r'»\s*(?=[\u0621-\u064a])', '»، ', t)
    t = re.sub(r'[-–—]', ' ، ', t).replace(',', '،').replace(';', '؛').replace('?', '؟')
    t = re.sub(r'\.\.+|…|[*@1\uf020/]', ' ', t)
    t = re.sub(r'([،؛:.؟!«(])(?:\s*،)+', r'\1', re.sub(r'\s+', ' ', t))
    return re.sub(r'([؟!.:؛])\s*،', r'\1', re.sub(r'\s+(?=[،؛:.؟!»)﴾])', '', t)).strip(' ،')


def main():
    d = json.loads((s.ROOT / 'launcher/hadith/data/enc/core-ar.json').read_text(encoding='utf-8'))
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

    out, left = [], {}
    for h in d:
        i = h['id']
        if i in SKIP:
            continue
        t = T[i]
        for a, b in FIX.get(i, []):
            if s.nfc(a) not in t:
                raise SystemExit(f'{i}: not found: {a}')
            t = t.replace(s.nfc(a), s.nfc(b))
        t, n, bad = punct(t), 0, []

        def f(m):
            nonlocal n
            w, end = m[0], bool(re.match(r'\s*[»)﴾"]*\s*(?:[،.؛:؟!]|$)', t[m.end():]))
            if gaps(w, end):
                n += 1
                r = fill(w, end)
                if not r:
                    bad.append(w)
                    return w
                w = r
            if end and re.search('[\u0621-\u064a]$', w) and not re.search('[اىويآة]$', w):
                w += '\u0652'
            return w
        x = re.sub(f'[\u0621-\u064a{M}]+', f, t)
        if bad:
            left[i] = bad
            continue
        text = re.sub(r'([؟!.:؛،])[،؛:.]+', r'\1', re.sub(r'([\u064b-\u0652])\1+', r'\1', s.spoken(0, x, {})))
        assert s.skeleton(text) == s.skeleton(punct(T[i])) or i in FIX, (i, s.skeleton(text), s.skeleton(T[i]))
        out.append({'n': int(i), 'text': text, 'fills': n})
    out.sort(key=lambda h: (h['fills'] / len(h['text'].split()), h['n']))
    (s.SPOKEN if hasattr(s, 'SPOKEN') else s.ROOT / 'source_data/hadith').joinpath('enc-spoken.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(out), 'hadith,', sum(len(h['text'].split()) for h in out), 'words;', len(left), 'left out')
    return left


if __name__ == '__main__':
    main()
